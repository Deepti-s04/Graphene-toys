import "server-only";

import type { Prisma, ProductStatus } from "@/generated/prisma/client";
import { trustedCloudinaryPublicId } from "@/lib/cloudinary-id";
import { prisma } from "@/lib/prisma";
import { revalidateCatalog } from "@/modules/catalog/cache";
import { AppError, notFound } from "@/server/api/errors";
import { destroyCloudinaryImages } from "@/server/providers/cloudinary";

import { PAGE_SIZE } from "./guard";
import { notReadyReasons } from "./publish-readiness";
import type { ProductInput } from "./product-schema";

export type ProductStockFilter = "in" | "low" | "out";
export type ProductAttention = "no-photo" | "no-price" | "no-description";
export const PLACEHOLDER_DESCRIPTION = "Details coming soon.";
const LOW = 5;

/** Per-product sellable stock (on hand minus held, across all options). */
const SELLABLE_SQL = `
  SELECT p.id, COALESCE(SUM(GREATEST(i."onHand" - i."reserved", 0)), 0)::int AS sellable
  FROM "Product" p
  LEFT JOIN "ProductVariant" v ON v."productId" = p.id
  LEFT JOIN "Inventory" i ON i."variantId" = v.id
  GROUP BY p.id`;

async function stockProductIds(stock: ProductStockFilter): Promise<string[]> {
  const cond = stock === "in" ? "sellable > 0" : stock === "low" ? `sellable BETWEEN 1 AND ${LOW}` : "sellable <= 0";
  const rows = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT id FROM (${SELLABLE_SQL}) s WHERE ${cond}`);
  return rows.map((r) => r.id);
}

export async function productStockCounts() {
  const [row] = await prisma.$queryRawUnsafe<{ in: number; low: number; out: number }[]>(
    `SELECT count(*) FILTER (WHERE sellable > 0)::int AS "in",
            count(*) FILTER (WHERE sellable BETWEEN 1 AND ${LOW})::int AS low,
            count(*) FILTER (WHERE sellable <= 0)::int AS "out"
     FROM (${SELLABLE_SQL}) s`,
  );
  return row ?? { in: 0, low: 0, out: 0 };
}

/** A category plus its sub-categories, so picking "Toy Vehicles" shows its cars and trucks too. */
async function categoryAndChildren(id: string): Promise<string[]> {
  const rows = await prisma.category.findMany({ where: { OR: [{ id }, { parentId: id }] }, select: { id: true } });
  return rows.map((r) => r.id);
}

export type ProductFilters = {
  q?: string;
  status?: ProductStatus;
  stock?: ProductStockFilter;
  categoryId?: string;
  attention?: ProductAttention;
};

/** The Prisma filter for the admin product list. Shared by the list, bulk edit and CSV export. */
export async function productWhere({ q, status, stock, categoryId, attention }: ProductFilters): Promise<Prisma.ProductWhereInput> {
  const and: Prisma.ProductWhereInput[] = [];
  if (stock) and.push({ id: { in: await stockProductIds(stock) } });
  if (categoryId) and.push({ categoryId: { in: await categoryAndChildren(categoryId) } });
  if (attention === "no-photo") and.push({ images: { none: {} } });
  if (attention === "no-price") and.push({ variants: { some: { sellingPricePaise: { lte: 100 } } } });
  if (attention === "no-description") and.push({ description: PLACEHOLDER_DESCRIPTION });
  return {
    ...(status ? { status } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { variants: { some: { sku: { contains: q, mode: "insensitive" } } } }] } : {}),
    ...(and.length ? { AND: and } : {}),
  };
}

export async function listProductsForAdmin({ page, ...filters }: ProductFilters & { page: number }) {
  const where = await productWhere(filters);
  const [rows, total, counts] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { imageUrl: true } },
        variants: { select: { sellingPricePaise: true, isActive: true, inventory: { select: { onHand: true, reserved: true } } } },
      },
    }),
    prisma.product.count({ where }),
    prisma.product.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const by = Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<ProductStatus, number>>;
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), counts: by };
}

export async function getFormOptions() {
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({ orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, parentId: true } }),
    prisma.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return {
    categories: categories.map((c) => ({ id: c.id, name: c.parentId ? `${names.get(c.parentId)} › ${c.name}` : c.name })).sort((a, b) => a.name.localeCompare(b.name)),
    brands,
  };
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : []);

export async function getProductForEdit(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      variants: { orderBy: { createdAt: "asc" }, include: { inventory: true } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!product) return null;
  const specs = Array.isArray(product.specifications) ? (product.specifications as { label?: unknown; value?: unknown }[]) : [];
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription ?? "",
    amazonAsin: product.amazonAsin ?? "",
    description: product.description,
    categoryId: product.categoryId,
    brandId: product.brandId ?? "",
    ageMin: product.ageMin,
    ageMax: product.ageMax,
    status: product.status,
    highlights: strings(product.highlights),
    playSteps: strings(product.playSteps),
    boxContents: strings(product.boxContents),
    safetyNotes: strings(product.safetyNotes),
    specifications: specs.filter((s) => typeof s.label === "string" && typeof s.value === "string").map((s) => ({ label: s.label as string, value: s.value as string })),
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name ?? "",
      mrp: (v.mrpPaise / 100).toString(),
      price: (v.sellingPricePaise / 100).toString(),
      isActive: v.isActive,
      stock: v.inventory?.onHand ?? 0,
    })),
    images: product.images.map((i) => ({
      id: i.id,
      url: i.imageUrl,
      alt: i.altText ?? "",
      publicId: i.publicId ?? undefined,
      width: i.width ?? undefined,
      height: i.height ?? undefined,
    })),
  };
}

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100) || "toy";
}

/** Creates or updates a product with its variants and images in one transaction. */
export async function saveProduct(input: ProductInput, adminId: string): Promise<{ id: string; slug: string }> {
  const slug = input.slug || slugify(input.name);
  let removedPublicIds: string[] = [];
  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = input.id
        ? await tx.product.findUnique({ where: { id: input.id }, select: { id: true, slug: true, status: true, publishedAt: true } })
        : null;
      if (input.id && !existing) throw notFound("Product");

      const data = {
        name: input.name,
        slug,
        shortDescription: input.shortDescription || null,
        amazonAsin: input.amazonAsin || null,
        description: input.description,
        categoryId: input.categoryId,
        brandId: input.brandId || null,
        ageMin: input.ageMin ?? null,
        ageMax: input.ageMax ?? null,
        status: input.status,
        publishedAt: input.status === "PUBLISHED" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
        highlights: input.highlights,
        playSteps: input.playSteps,
        boxContents: input.boxContents,
        safetyNotes: input.safetyNotes,
        specifications: input.specifications,
      };
      const product = existing
        ? await tx.product.update({ where: { id: existing.id }, data })
        : await tx.product.create({ data });

      // Variants: update known ones, create new ones (with opening stock), never delete (orders point at them).
      const known = new Set((await tx.productVariant.findMany({ where: { productId: product.id }, select: { id: true } })).map((v) => v.id));
      for (const variant of input.variants) {
        const fields = {
          sku: variant.sku,
          name: variant.name || null,
          mrpPaise: variant.mrp,
          sellingPricePaise: variant.price,
          isActive: variant.isActive,
        };
        if (variant.id && known.has(variant.id)) {
          await tx.productVariant.update({ where: { id: variant.id }, data: fields });
        } else {
          const created = await tx.productVariant.create({ data: { ...fields, productId: product.id } });
          await tx.inventory.create({ data: { variantId: created.id, onHand: variant.stock } });
          if (variant.stock > 0) {
            await tx.inventoryMovement.create({
              data: { variantId: created.id, delta: variant.stock, reason: "initial_stock", actorId: adminId, referenceType: "Adjustment" },
            });
          }
        }
      }

      // Images: keep order, update/create, remove the ones taken out.
      const keep = new Set<string>();
      for (const [i, image] of input.images.entries()) {
        // A Cloudinary id only counts if the URL really is that account's photo.
        const publicId = trustedCloudinaryPublicId(image.url, image.publicId);
        const fields = {
          imageUrl: image.url,
          altText: image.alt || null,
          sortOrder: i,
          publicId,
          width: image.width ?? null,
          height: image.height ?? null,
        };
        if (image.id) {
          const updated = await tx.productImage.updateMany({ where: { id: image.id, productId: product.id }, data: fields });
          if (updated.count) {
            keep.add(image.id);
            continue;
          }
        }
        keep.add((await tx.productImage.create({ data: { ...fields, productId: product.id } })).id);
      }
      // Saving a toy as Published has to pass the same checks as the Publish button and bulk publishing.
      if (input.status === "PUBLISHED") {
        const problem = (await notReadyReasons(tx, [product.id])).get(product.id);
        if (problem) throw new AppError("CONFLICT", `${problem.name} can't be published yet: ${problem.reason}. Save it as a draft, or fix that first.`);
      }
      const removed = await tx.productImage.findMany({
        where: { productId: product.id, id: { notIn: [...keep] } },
        select: { id: true, publicId: true },
      });
      await tx.productImage.deleteMany({ where: { id: { in: removed.map((r) => r.id) } } });
      removedPublicIds = removed.flatMap((r) => (r.publicId ? [r.publicId] : []));

      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: existing ? "product.update" : "product.create",
          targetType: "Product",
          targetId: product.id,
          metadata: { status: input.status, variants: input.variants.length },
        },
      });
      return { id: product.id, slug: product.slug, oldSlug: existing?.slug };
    });
    revalidateCatalog({ productSlugs: [result.slug, ...(result.oldSlug && result.oldSlug !== result.slug ? [result.oldSlug] : [])], categories: true, brands: true });
    // Photos taken off the product are removed from Cloudinary too (best effort).
    await destroyCloudinaryImages(removedPublicIds);
    return { id: result.id, slug: result.slug };
  } catch (error) {
    const err = error as { code?: string; meta?: unknown };
    if (err.code === "P2002") {
      // The driver adapter reports the constraint under different keys, so look at all of meta.
      const isSku = JSON.stringify(err.meta ?? "").toLowerCase().includes("sku");
      throw new AppError("CONFLICT", isSku ? "One of those SKUs is already used by another toy." : "Another toy already uses that link (slug). Change it.", {
        fields: isSku ? undefined : { slug: ["Already in use."] },
      });
    }
    throw error;
  }
}

export async function setProductStatus(id: string, status: ProductStatus, adminId: string) {
  const product = await prisma.$transaction(async (tx) => {
    const found = await tx.product.findUnique({ where: { id }, select: { id: true, slug: true, status: true, publishedAt: true, variants: { select: { isActive: true } } } });
    if (!found) throw notFound("Product");
    if (status === "PUBLISHED") {
      // The same checks as bulk publishing: an option, a real price, a photo and a category.
      const problem = (await notReadyReasons(tx, [id])).get(id);
      if (problem) {
        throw new AppError("CONFLICT", `${problem.name} can't be published yet: ${problem.reason}.`);
      }
    }
    await tx.product.update({ where: { id }, data: { status, publishedAt: status === "PUBLISHED" ? (found.publishedAt ?? new Date()) : found.publishedAt } });
    await tx.auditLog.create({ data: { actorId: adminId, action: `product.${status.toLowerCase()}`, targetType: "Product", targetId: id, metadata: { from: found.status, to: status } } });
    return found;
  });
  revalidateCatalog({ productSlugs: [product.slug], categories: true, brands: true });
  return { status };
}
