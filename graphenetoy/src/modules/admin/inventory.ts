import "server-only";

import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";

import { PAGE_SIZE } from "./guard";

export type StockFilter = "all" | "in" | "low" | "out";
export const LOW_STOCK = 5;

type Row = {
  variantId: string;
  sku: string;
  variant: string | null;
  product: string;
  slug: string;
  status: string;
  onHand: number;
  reserved: number;
  active: boolean;
};

export async function listInventory({
  q,
  filter,
  page,
  categoryId,
  status,
}: {
  q?: string;
  filter: StockFilter;
  page: number;
  categoryId?: string;
  status?: "PUBLISHED" | "DRAFT";
}) {
  const like = q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null;
  const categoryIds = categoryId
    ? (await prisma.category.findMany({ where: { OR: [{ id: categoryId }, { parentId: categoryId }] }, select: { id: true } })).map((c) => c.id)
    : null;
  const having =
    filter === "in" ? `AND COALESCE(i."onHand" - i."reserved", 0) > 0`
    : filter === "low" ? `AND COALESCE(i."onHand" - i."reserved", 0) BETWEEN 1 AND ${LOW_STOCK}`
    : filter === "out" ? `AND COALESCE(i."onHand" - i."reserved", 0) <= 0`
    : "";
  // Values are bound; only the constant fragments above are interpolated.
  const base = `
    FROM "ProductVariant" v
    JOIN "Product" p ON p.id = v."productId"
    LEFT JOIN "Inventory" i ON i."variantId" = v.id
    WHERE p.status <> 'ARCHIVED'
      AND ($1::text IS NULL OR p.name ILIKE $1 OR v.sku ILIKE $1 OR v.name ILIKE $1)
      AND ($2::text[] IS NULL OR p."categoryId" = ANY($2::text[]))
      AND ($3::text IS NULL OR p.status::text = $3)
      ${having}`;
  const [rows, count] = await Promise.all([
    prisma.$queryRawUnsafe<Row[]>(
      `SELECT v.id AS "variantId", v.sku, v.name AS variant, p.name AS product, p.slug, p.status::text AS status,
              COALESCE(i."onHand", 0)::int AS "onHand", COALESCE(i."reserved", 0)::int AS reserved, v."isActive" AS active
       ${base} ORDER BY COALESCE(i."onHand" - i."reserved", 0) ASC, p.name, v.sku LIMIT $4 OFFSET $5`,
      like,
      categoryIds,
      status ?? null,
      PAGE_SIZE,
      (page - 1) * PAGE_SIZE,
    ),
    prisma.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n ${base}`, like, categoryIds, status ?? null),
  ]);
  const total = count[0]?.n ?? 0;
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** How many options are in stock, low or sold out (for the tab counts). */
export async function inventoryCounts() {
  const [row] = await prisma.$queryRawUnsafe<{ all: number; in: number; low: number; out: number }[]>(
    `SELECT count(*)::int AS "all",
            count(*) FILTER (WHERE s > 0)::int AS "in",
            count(*) FILTER (WHERE s BETWEEN 1 AND ${LOW_STOCK})::int AS low,
            count(*) FILTER (WHERE s <= 0)::int AS "out"
     FROM (
       SELECT COALESCE(i."onHand" - i."reserved", 0) AS s
       FROM "ProductVariant" v
       JOIN "Product" p ON p.id = v."productId"
       LEFT JOIN "Inventory" i ON i."variantId" = v.id
       WHERE p.status <> 'ARCHIVED'
     ) t`,
  );
  return row ?? { all: 0, in: 0, low: 0, out: 0 };
}

export async function recentMovements(limit = 12) {
  return prisma.inventoryMovement.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
      actor: { select: { name: true } },
    },
  });
}

/**
 * Sets stock to an exact count (a stocktake) or adds/removes units. Never lets onHand drop
 * below what is reserved, so the invariant 0 <= reserved <= onHand holds (RFC §7.4).
 */
export async function adjustStock(
  input: { variantId: string; mode: "set" | "add"; quantity: number; reason: string; notes?: string },
  adminId: string,
) {
  return prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({ where: { id: input.variantId }, select: { id: true } });
    if (!variant) throw notFound("Variant");
    await tx.inventory.upsert({ where: { variantId: input.variantId }, create: { variantId: input.variantId }, update: {} });
    const rows = await tx.$queryRaw<{ onHand: number; reserved: number }[]>`
      SELECT "onHand", "reserved" FROM "Inventory" WHERE "variantId" = ${input.variantId} FOR UPDATE`;
    const { onHand, reserved } = rows[0];
    const target = input.mode === "set" ? input.quantity : onHand + input.quantity;
    if (target < reserved) {
      throw new AppError(
        "CONFLICT",
        `${reserved} unit${reserved === 1 ? " is" : "s are"} held for open orders, so stock can't go below ${reserved}.`,
      );
    }
    const delta = target - onHand;
    if (delta === 0) return { onHand };
    await tx.$executeRaw`
      UPDATE "Inventory" SET "onHand" = ${target}, "version" = "version" + 1, "updatedAt" = now()
      WHERE "variantId" = ${input.variantId}`;
    await tx.inventoryMovement.create({
      data: { variantId: input.variantId, delta, reason: input.reason, actorId: adminId, notes: input.notes || null, referenceType: "Adjustment" },
    });
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: "inventory.adjust",
        targetType: "ProductVariant",
        targetId: input.variantId,
        reason: input.reason,
        metadata: { from: onHand, to: target, delta },
      },
    });
    return { onHand: target };
  });
}
