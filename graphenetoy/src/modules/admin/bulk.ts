import "server-only";

import { Prisma, type ProductStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { revalidateCatalog } from "@/modules/catalog/cache";
import { AppError } from "@/server/api/errors";

import { parseCsv } from "./csv";
import { productWhere, type ProductFilters } from "./products";

// Bulk product edits (admin). Used by the product list's select-many toolbar and by the CSV
// import. Every change writes an AuditLog row in the same transaction.

const MAX_BULK = 2000;
/** Prices at or below this are the ₹1 placeholder from the stock import. */
const PLACEHOLDER_PRICE_PAISE = 100;
const UNCATEGORISED_SLUG = "uncategorised";

export type BulkScope = { ids: string[] } | { filters: ProductFilters };
export type BulkOp =
  | { type: "category"; categoryId: string }
  | { type: "status"; status: ProductStatus }
  | { type: "price"; sellingPaise: number; mrpPaise?: number };

export type BulkResult = { updated: number; skipped: { name: string; reason: string }[] };

async function resolveIds(scope: BulkScope): Promise<string[]> {
  if ("ids" in scope) return [...new Set(scope.ids)];
  const rows = await prisma.product.findMany({ where: await productWhere(scope.filters), select: { id: true }, take: MAX_BULK + 1 });
  if (rows.length > MAX_BULK) throw new AppError("VALIDATION_ERROR", `That's more than ${MAX_BULK} toys. Narrow the filters and try again.`);
  return rows.map((r) => r.id);
}

/** Why a product can't go live yet, or null when it's ready. Reads the current database state. */
async function notReadyReasons(tx: Prisma.TransactionClient, ids: string[]): Promise<Map<string, { name: string; reason: string }>> {
  const products = await tx.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      category: { select: { slug: true } },
      _count: { select: { images: true } },
      variants: { where: { isActive: true }, select: { sellingPricePaise: true } },
    },
  });
  const out = new Map<string, { name: string; reason: string }>();
  for (const p of products) {
    const reason =
      p.variants.length === 0 ? "no active option"
      : p.variants.some((v) => v.sellingPricePaise <= PLACEHOLDER_PRICE_PAISE) ? "price not set"
      : p._count.images === 0 ? "no photo"
      : p.category.slug === UNCATEGORISED_SLUG ? "still uncategorised"
      : null;
    if (reason) out.set(p.id, { name: p.name, reason });
  }
  return out;
}

async function setStatus(tx: Prisma.TransactionClient, ids: string[], status: ProductStatus): Promise<BulkResult> {
  const skipped: BulkResult["skipped"] = [];
  let allowed = ids;
  if (status === "PUBLISHED") {
    const blocked = await notReadyReasons(tx, ids);
    skipped.push(...blocked.values());
    allowed = ids.filter((id) => !blocked.has(id));
  }
  if (allowed.length === 0) return { updated: 0, skipped };
  const now = new Date();
  if (status === "PUBLISHED") {
    await tx.product.updateMany({ where: { id: { in: allowed }, publishedAt: null }, data: { status, publishedAt: now } });
    await tx.product.updateMany({ where: { id: { in: allowed }, publishedAt: { not: null } }, data: { status } });
  } else {
    await tx.product.updateMany({ where: { id: { in: allowed } }, data: { status } });
  }
  return { updated: allowed.length, skipped };
}

export async function applyBulk(scope: BulkScope, op: BulkOp, adminId: string): Promise<BulkResult> {
  const ids = await resolveIds(scope);
  if (ids.length === 0) throw new AppError("VALIDATION_ERROR", "Select at least one toy.");

  const result = await prisma.$transaction(async (tx) => {
    let res: BulkResult;
    if (op.type === "category") {
      const category = await tx.category.findUnique({ where: { id: op.categoryId }, select: { id: true } });
      if (!category) throw new AppError("VALIDATION_ERROR", "That category doesn't exist.");
      res = { updated: (await tx.product.updateMany({ where: { id: { in: ids } }, data: { categoryId: op.categoryId } })).count, skipped: [] };
    } else if (op.type === "status") {
      res = await setStatus(tx, ids, op.status);
    } else {
      if (op.mrpPaise != null && op.mrpPaise < op.sellingPaise) throw new AppError("VALIDATION_ERROR", "The MRP can't be lower than the selling price.");
      // Without an MRP, the MRP is only raised if it would fall below the new price.
      if (op.mrpPaise != null) {
        await tx.$executeRaw`UPDATE "ProductVariant" SET "sellingPricePaise" = ${op.sellingPaise}, "mrpPaise" = ${op.mrpPaise}, "updatedAt" = now() WHERE "productId" IN (${Prisma.join(ids)})`;
      } else {
        await tx.$executeRaw`UPDATE "ProductVariant" SET "sellingPricePaise" = ${op.sellingPaise}, "mrpPaise" = GREATEST("mrpPaise", ${op.sellingPaise}), "updatedAt" = now() WHERE "productId" IN (${Prisma.join(ids)})`;
      }
      res = { updated: ids.length, skipped: [] };
    }
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: `product.bulk_${op.type}`,
        targetType: "Product",
        targetId: "bulk",
        metadata: { op: JSON.parse(JSON.stringify(op)), requested: ids.length, updated: res.updated, sample: ids.slice(0, 25) },
      },
    });
    return res;
  });

  const slugs = await prisma.product.findMany({ where: { id: { in: ids } }, select: { slug: true } });
  revalidateCatalog({ productSlugs: slugs.map((s) => s.slug), categories: true, brands: true });
  return result;
}

// ---------------------------------------------------------------------------
// CSV import (one row per option, matched by SKU)
// ---------------------------------------------------------------------------

export const CSV_COLUMNS = ["sku", "name", "category", "price", "mrp", "status", "description", "age_min", "age_max", "stock"] as const;
const RUPEES = /^\d{1,7}(\.\d{1,2})?$/;

export type ImportReport = {
  applied: boolean;
  rows: number;
  /** Options (SKUs) whose price, MRP or product details changed. */
  changed: number;
  errors: { row: number; sku: string; message: string }[];
  /** Products that couldn't be published and why. */
  notPublished: { name: string; reason: string }[];
};

class RollbackPreview extends Error {}

/** Reads the CSV, checks every row and (when `apply`) saves the valid ones. A preview does the same work, then rolls back. */
export async function importProductsCsv(text: string, apply: boolean, adminId: string): Promise<ImportReport> {
  if (text.length > 2_000_000) throw new AppError("VALIDATION_ERROR", "That file is too big. Keep it under 2 MB.");
  const table = parseCsv(text);
  if (table.length < 2) throw new AppError("VALIDATION_ERROR", "The file has no rows. Export the products first and edit that file.");
  const header = table[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  if (col("sku") < 0) throw new AppError("VALIDATION_ERROR", "The first row must have a “sku” column. Export the products first and edit that file.");
  const get = (row: string[], name: string) => (col(name) >= 0 ? (row[col(name)] ?? "").trim() : "");
  const body = table.slice(1);
  if (body.length > 5000) throw new AppError("VALIDATION_ERROR", "Import at most 5,000 rows at a time.");

  const categories = await prisma.category.findMany({ select: { id: true, slug: true, name: true } });
  const categoryBy = new Map<string, string>();
  for (const c of categories) {
    categoryBy.set(c.slug.toLowerCase(), c.id);
    categoryBy.set(c.name.toLowerCase(), c.id);
  }
  const variants = await prisma.productVariant.findMany({
    where: { sku: { in: body.map((r) => get(r, "sku")).filter(Boolean) } },
    select: { id: true, sku: true, productId: true, mrpPaise: true, sellingPricePaise: true, product: { select: { name: true } } },
  });
  const bySku = new Map(variants.map((v) => [v.sku.toLowerCase(), v]));

  const report: ImportReport = { applied: apply, rows: body.length, changed: 0, errors: [], notPublished: [] };
  const wantPublish = new Map<string, { status: ProductStatus; name: string }>();

  try {
    await prisma.$transaction(
      async (tx) => {
        for (const [i, row] of body.entries()) {
          const sku = get(row, "sku");
          const fail = (message: string) => report.errors.push({ row: i + 2, sku, message });
          const variant = bySku.get(sku.toLowerCase());
          if (!variant) {
            fail("No toy has this SKU.");
            continue;
          }
          const variantData: Prisma.ProductVariantUpdateInput = {};
          const productData: Prisma.ProductUpdateInput = {};
          const price = get(row, "price");
          const mrp = get(row, "mrp");
          let bad = false;
          for (const [label, value] of [["price", price], ["mrp", mrp]] as const) {
            if (value && !RUPEES.test(value)) {
              fail(`${label} must be an amount like 499 or 499.50.`);
              bad = true;
            }
          }
          const sellingPaise = price ? Math.round(Number(price) * 100) : variant.sellingPricePaise;
          const mrpPaise = mrp ? Math.round(Number(mrp) * 100) : Math.max(variant.mrpPaise, sellingPaise);
          if (!bad && (price || mrp)) {
            if (mrpPaise < sellingPaise) {
              fail("The MRP can't be lower than the price.");
              bad = true;
            } else {
              variantData.sellingPricePaise = sellingPaise;
              variantData.mrpPaise = mrpPaise;
            }
          }
          const category = get(row, "category");
          if (category) {
            const id = categoryBy.get(category.toLowerCase());
            if (!id) {
              fail(`Unknown category “${category}”. Use a category name or its slug.`);
              bad = true;
            } else productData.category = { connect: { id } };
          }
          const description = get(row, "description");
          if (description) productData.description = description.slice(0, 5000);
          for (const [field, column] of [["ageMin", "age_min"], ["ageMax", "age_max"]] as const) {
            const value = get(row, column);
            if (!value) continue;
            const n = Number(value);
            if (!Number.isInteger(n) || n < 0 || n > 18) {
              fail(`${column} must be a whole number from 0 to 18.`);
              bad = true;
            } else productData[field] = n;
          }
          const status = get(row, "status").toUpperCase();
          if (status && !["DRAFT", "PUBLISHED", "ARCHIVED"].includes(status)) {
            fail("status must be DRAFT, PUBLISHED or ARCHIVED.");
            bad = true;
          }
          if (bad) continue;

          if (Object.keys(variantData).length) await tx.productVariant.update({ where: { id: variant.id }, data: variantData });
          if (Object.keys(productData).length) await tx.product.update({ where: { id: variant.productId }, data: productData });
          if (Object.keys(variantData).length || Object.keys(productData).length) report.changed++;
          if (status) wantPublish.set(variant.productId, { status: status as ProductStatus, name: variant.product.name });
        }

        // Status last, so the readiness check sees the prices and categories from this same file.
        for (const status of ["PUBLISHED", "DRAFT", "ARCHIVED"] as const) {
          const ids = [...wantPublish].filter(([, v]) => v.status === status).map(([id]) => id);
          if (ids.length === 0) continue;
          const res = await setStatus(tx, ids, status);
          report.notPublished.push(...res.skipped);
        }
        if (apply) {
          await tx.auditLog.create({
            data: { actorId: adminId, action: "product.csv_import", targetType: "Product", targetId: "bulk", metadata: { rows: body.length, changed: report.changed, errors: report.errors.length } },
          });
        } else {
          throw new RollbackPreview();
        }
      },
      { timeout: 120_000, maxWait: 20_000 },
    );
  } catch (error) {
    if (!(error instanceof RollbackPreview)) throw error;
  }
  if (apply) {
    const slugs = await prisma.product.findMany({ where: { id: { in: variants.map((v) => v.productId) } }, select: { slug: true } });
    revalidateCatalog({ productSlugs: slugs.map((s) => s.slug), categories: true, brands: true });
  }
  return report;
}

