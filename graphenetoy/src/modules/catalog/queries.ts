import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AGE_GROUPS, AGE_GROUP_KEYS, type AgeGroup, type ProductListQuery } from "./schemas";
import type { ProductSort } from "./types";

/**
 * Listing and search SQL (RFC §6.3, §8.3). Raw SQL because sorting and filtering by
 * the cheapest active variant, live stock and full-text rank in one indexed query is
 * not expressible in the Prisma query API. Every value is a bound parameter; the only
 * interpolated SQL comes from the fixed ORDER BY allowlist below.
 *
 * Nothing here is cached: results always reflect current prices, publishing and stock.
 */

export type ProductCardRow = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  ageMin: number | null;
  ageMax: number | null;
  categorySlug: string;
  categoryName: string;
  brandSlug: string | null;
  brandName: string | null;
  minPrice: number;
  maxPrice: number;
  mrpPaise: number;
  currency: string;
  variantId: string;
  variantCount: number;
  available: number;
  imageUrl: string | null;
  imageAlt: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
};

/**
 * Turns free text into a prefix tsquery: "remote ca" → "remote:* & ca:*", so results
 * update while the shopper is still typing. Only letters and digits survive, which
 * leaves no tsquery syntax to inject. Returns null when nothing searchable remains.
 */
export function toPrefixTsQuery(text: string): string | null {
  const terms = text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) ?? [];
  return terms.length ? terms.map((term) => `${term}:*`).join(" & ") : null;
}

// Weighted search document: name (A), brand and category (B), short description (B),
// description (C). Brand and category are part of it so "playorbit buggy" matches.
const SEARCH_DOCUMENT = Prisma.sql`(
  setweight(to_tsvector('english', coalesce(p."name", '')), 'A') ||
  setweight(to_tsvector('english', coalesce(b."name", '')), 'B') ||
  setweight(to_tsvector('english', coalesce(c."name", '')), 'B') ||
  setweight(to_tsvector('english', coalesce(p."shortDescription", '')), 'B') ||
  setweight(to_tsvector('english', coalesce(p."description", '')), 'C')
)`;

// Cheapest active variant's price/MRP, the most expensive price, and live sellable
// stock (onHand - reserved, never negative) across active variants. Products with no
// active variant drop out: there is nothing to buy.
const FROM_PRODUCTS = Prisma.sql`
  FROM "Product" p
  JOIN "Category" c ON c."id" = p."categoryId"
  LEFT JOIN "Brand" b ON b."id" = p."brandId"
  JOIN LATERAL (
    SELECT
      MIN(pv."sellingPricePaise")::int AS "minPrice",
      MAX(pv."sellingPricePaise")::int AS "maxPrice",
      (array_agg(pv."mrpPaise" ORDER BY pv."sellingPricePaise", pv."id"))[1]::int AS "mrpPaise",
      (array_agg(pv."currency" ORDER BY pv."sellingPricePaise", pv."id"))[1] AS "currency",
      (array_agg(pv."id" ORDER BY pv."sellingPricePaise", pv."id"))[1] AS "variantId",
      COUNT(*)::int AS "variantCount",
      COALESCE(SUM(GREATEST(COALESCE(i."onHand", 0) - COALESCE(i."reserved", 0), 0)), 0)::int AS "available"
    FROM "ProductVariant" pv
    LEFT JOIN "Inventory" i ON i."variantId" = pv."id"
    WHERE pv."productId" = p."id" AND pv."isActive" = true
    HAVING COUNT(*) > 0
  ) v ON true`;

function whereClause(query: ProductListQuery, tsQuery: string | null) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`p."status" = 'PUBLISHED'`,
    Prisma.sql`c."isActive" = true`,
    Prisma.sql`(p."brandId" IS NULL OR b."isActive" = true)`,
  ];

  if (tsQuery) {
    conditions.push(Prisma.sql`${SEARCH_DOCUMENT} @@ to_tsquery('english', ${tsQuery})`);
  }
  if (query.category) {
    // The category and every active subcategory below it.
    conditions.push(Prisma.sql`p."categoryId" IN (
      WITH RECURSIVE tree AS (
        SELECT "id" FROM "Category" WHERE "slug" = ${query.category} AND "isActive" = true
        UNION ALL
        SELECT child."id" FROM "Category" child JOIN tree ON child."parentId" = tree."id"
        WHERE child."isActive" = true
      )
      SELECT "id" FROM tree
    )`);
  }
  if (query.brand?.length) {
    conditions.push(Prisma.sql`b."slug" IN (${Prisma.join(query.brand)})`);
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    // Matches when any active variant is in range, so a ₹1,000–₹3,000 range
    // product shows up for "above ₹2,500".
    conditions.push(Prisma.sql`EXISTS (
      SELECT 1 FROM "ProductVariant" pr
      WHERE pr."productId" = p."id" AND pr."isActive" = true
        AND pr."sellingPricePaise" >= ${query.minPrice ?? 0}
        AND pr."sellingPricePaise" <= ${query.maxPrice ?? 2147483647}
    )`);
  }
  if (query.age !== undefined) {
    conditions.push(Prisma.sql`(p."ageMin" IS NULL OR p."ageMin" <= ${query.age})`);
    conditions.push(Prisma.sql`(p."ageMax" IS NULL OR p."ageMax" >= ${query.age})`);
  }
  if (query.ageGroup) {
    const band = AGE_GROUPS[query.ageGroup];
    conditions.push(Prisma.sql`(p."ageMin" IS NULL OR p."ageMin" <= ${band.max})`);
    conditions.push(Prisma.sql`(p."ageMax" IS NULL OR p."ageMax" >= ${band.min})`);
  }
  if (query.inStock) {
    conditions.push(Prisma.sql`v."available" > 0`);
  }

  return Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
}

// Fixed allowlist; each ends with p."id" so equal values have a stable order and
// pages never repeat or skip a product.
const ORDER_BY: Record<ProductSort, Prisma.Sql> = {
  relevance: Prisma.sql`ORDER BY "rank" DESC, p."publishedAt" DESC NULLS LAST, p."id" ASC`,
  newest: Prisma.sql`ORDER BY p."publishedAt" DESC NULLS LAST, p."id" ASC`,
  price_asc: Prisma.sql`ORDER BY v."minPrice" ASC, p."id" ASC`,
  price_desc: Prisma.sql`ORDER BY v."minPrice" DESC, p."id" ASC`,
  name_asc: Prisma.sql`ORDER BY lower(p."name") ASC, p."id" ASC`,
};

export async function queryProductCards(
  query: ProductListQuery,
  sort: ProductSort,
): Promise<{ rows: ProductCardRow[]; total: number }> {
  const tsQuery = query.q ? toPrefixTsQuery(query.q) : null;
  if (query.q && !tsQuery) return { rows: [], total: 0 };

  const where = whereClause(query, tsQuery);
  const rank = tsQuery
    ? Prisma.sql`ts_rank(${SEARCH_DOCUMENT}, to_tsquery('english', ${tsQuery}))`
    : Prisma.sql`0`;
  const offset = (query.page - 1) * query.pageSize;

  const [rows, count] = await Promise.all([
    prisma.$queryRaw<ProductCardRow[]>`
      SELECT
        p."id", p."slug", p."name", p."shortDescription", p."ageMin", p."ageMax",
        c."slug" AS "categorySlug", c."name" AS "categoryName",
        b."slug" AS "brandSlug", b."name" AS "brandName",
        v."minPrice", v."maxPrice", v."mrpPaise", v."currency", v."variantId", v."variantCount", v."available",
        img."imageUrl", img."altText" AS "imageAlt", img."width" AS "imageWidth", img."height" AS "imageHeight",
        ${rank} AS "rank"
      ${FROM_PRODUCTS}
      LEFT JOIN LATERAL (
        SELECT "imageUrl", "altText", "width", "height" FROM "ProductImage"
        WHERE "productId" = p."id"
        ORDER BY "sortOrder" ASC, "createdAt" ASC, "id" ASC
        LIMIT 1
      ) img ON true
      ${where}
      ${ORDER_BY[sort]}
      LIMIT ${query.pageSize} OFFSET ${offset}`,
    prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(*)::int AS "total" ${FROM_PRODUCTS} ${where}`,
  ]);

  return { rows, total: count[0]?.total ?? 0 };
}

export async function activeCategoryExists(slug: string): Promise<boolean> {
  const found = await prisma.category.findFirst({ where: { slug, isActive: true }, select: { id: true } });
  return found !== null;
}

/** Listable products per age band, in one pass (a toy counts in every band it overlaps). */
export async function countProductsByAgeGroup(): Promise<Record<AgeGroup, number>> {
  const columns = AGE_GROUP_KEYS.map((key) => {
    const band = AGE_GROUPS[key];
    return Prisma.sql`COUNT(*) FILTER (WHERE (p."ageMin" IS NULL OR p."ageMin" <= ${band.max})
      AND (p."ageMax" IS NULL OR p."ageMax" >= ${band.min}))::int AS ${Prisma.raw(`"${key}"`)}`;
  });
  const rows = await prisma.$queryRaw<Record<AgeGroup, number>[]>`
    SELECT ${Prisma.join(columns)}
    ${FROM_PRODUCTS}
    WHERE p."status" = 'PUBLISHED' AND c."isActive" = true AND (p."brandId" IS NULL OR b."isActive" = true)`;
  return rows[0];
}
