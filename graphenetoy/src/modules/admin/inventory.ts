import "server-only";

import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";

import { PAGE_SIZE } from "./guard";

export type StockFilter = "all" | "low" | "out";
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

export async function listInventory({ q, filter, page }: { q?: string; filter: StockFilter; page: number }) {
  const like = q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null;
  const having =
    filter === "low" ? `AND COALESCE(i."onHand" - i."reserved", 0) BETWEEN 1 AND ${LOW_STOCK}`
    : filter === "out" ? `AND COALESCE(i."onHand" - i."reserved", 0) <= 0`
    : "";
  // Values are bound; only the two constant fragments above are interpolated.
  const base = `
    FROM "ProductVariant" v
    JOIN "Product" p ON p.id = v."productId"
    LEFT JOIN "Inventory" i ON i."variantId" = v.id
    WHERE p.status <> 'ARCHIVED'
      AND ($1::text IS NULL OR p.name ILIKE $1 OR v.sku ILIKE $1 OR v.name ILIKE $1)
      ${having}`;
  const [rows, count] = await Promise.all([
    prisma.$queryRawUnsafe<Row[]>(
      `SELECT v.id AS "variantId", v.sku, v.name AS variant, p.name AS product, p.slug, p.status::text AS status,
              COALESCE(i."onHand", 0)::int AS "onHand", COALESCE(i."reserved", 0)::int AS reserved, v."isActive" AS active
       ${base} ORDER BY COALESCE(i."onHand" - i."reserved", 0) ASC, p.name, v.sku LIMIT $2 OFFSET $3`,
      like,
      PAGE_SIZE,
      (page - 1) * PAGE_SIZE,
    ),
    prisma.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n ${base}`, like),
  ]);
  const total = count[0]?.n ?? 0;
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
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
