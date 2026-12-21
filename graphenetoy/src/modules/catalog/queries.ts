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
  amazonAsin: string | null;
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
  const terms = searchTerms(text);
  return terms.length ? terms.map((term) => `${term}:*`).join(" & ") : null;
}

/** Lower-cased letter/digit words of a search, at most 8. Nothing else survives. */
function searchTerms(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) ?? [];
}

/**
 * Fuzzy search (ADR-032). Shorter than this, trigram matches are mostly noise, so only the
 * prefix full-text search runs.
 */
const FUZZY_MIN_CHARS = 3;
/** word_similarity() floors: product names are matched more loosely than types (categories). */
const NAME_SIMILARITY = 0.4;
const TYPE_SIMILARITY = 0.5;

/**
 * Normalised text for trigram matching ("Remote  CAR!" → "remote car"), or null when too
 * short. Only letters, digits and single spaces, so it is also safe inside LIKE patterns.
 */
export function toFuzzyText(text: string): string | null {
  const fuzzy = searchTerms(text).join(" ");
  return fuzzy.length >= FUZZY_MIN_CHARS ? fuzzy : null;
}

/** The search a listing runs: prefix full-text plus, when long enough, fuzzy name/type text. */
type SearchTerms = { tsQuery: string; fuzzy: string | null };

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
  LEFT JOIN "Category" pc ON pc."id" = c."parentId"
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

/**
 * How well a product's name, or its type (its category or that category's parent), matches
 * the fuzzy text: 0 to 1. A type match counts a little less than a name match.
 */
function fuzzyScore(fuzzy: string) {
  return Prisma.sql`GREATEST(
    word_similarity(${fuzzy}, lower(p."name")),
    0.8 * word_similarity(${fuzzy}, lower(c."name")),
    0.7 * word_similarity(${fuzzy}, lower(coalesce(pc."name", '')))
  )`;
}

function whereClause(query: ProductListQuery, search: SearchTerms | null) {
  const conditions: Prisma.Sql[] = [
    Prisma.sql`p."status" = 'PUBLISHED'`,
    Prisma.sql`c."isActive" = true`,
    Prisma.sql`(p."brandId" IS NULL OR b."isActive" = true)`,
  ];

  if (search) {
    // Exact/prefix words anywhere (name, brand, type, descriptions), or a close-enough
    // spelling of the product's name or type: "robt" → Robot, "plushy" → Plush.
    const fullText = Prisma.sql`${SEARCH_DOCUMENT} @@ to_tsquery('english', ${search.tsQuery})`;
    conditions.push(
      search.fuzzy
        ? Prisma.sql`(${fullText}
            OR word_similarity(${search.fuzzy}, lower(p."name")) >= ${NAME_SIMILARITY}
            OR word_similarity(${search.fuzzy}, lower(c."name")) >= ${TYPE_SIMILARITY}
            OR word_similarity(${search.fuzzy}, lower(coalesce(pc."name", ''))) >= ${TYPE_SIMILARITY})`
        : fullText,
    );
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
  const search: SearchTerms | null = tsQuery ? { tsQuery, fuzzy: toFuzzyText(query.q ?? "") } : null;

  const where = whereClause(query, search);
  // Relevance: full-text rank plus how closely the name or type is spelled.
  const rank = search
    ? search.fuzzy
      ? Prisma.sql`(ts_rank(${SEARCH_DOCUMENT}, to_tsquery('english', ${search.tsQuery})) + ${fuzzyScore(search.fuzzy)})`
      : Prisma.sql`ts_rank(${SEARCH_DOCUMENT}, to_tsquery('english', ${search.tsQuery}))`
    : Prisma.sql`0`;
  const offset = (query.page - 1) * query.pageSize;

  const [rows, count] = await Promise.all([
    prisma.$queryRaw<ProductCardRow[]>`
      SELECT
        p."id", p."slug", p."name", p."shortDescription", p."amazonAsin", p."ageMin", p."ageMax",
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

export type SearchTypeRow = { slug: string; name: string; parentName: string | null };

/**
 * Types (categories) whose name contains or closely matches the search, best first, for the
 * header suggestions (ADR-032). Only active categories under an active (or no) parent.
 */
export async function querySearchTypes(text: string, limit: number): Promise<SearchTypeRow[]> {
  const fuzzy = searchTerms(text).join(" ");
  if (!fuzzy) return [];
  const contains = `%${fuzzy}%`;
  return prisma.$queryRaw<SearchTypeRow[]>`
    SELECT c."slug", c."name", pc."name" AS "parentName"
    FROM "Category" c
    LEFT JOIN "Category" pc ON pc."id" = c."parentId"
    WHERE c."isActive" = true AND (pc."id" IS NULL OR pc."isActive" = true)
      AND (lower(c."name") LIKE ${contains}
        OR (${fuzzy.length >= FUZZY_MIN_CHARS} AND word_similarity(${fuzzy}, lower(c."name")) >= ${TYPE_SIMILARITY}))
    ORDER BY
      (lower(c."name") LIKE ${`${fuzzy}%`}) DESC,
      word_similarity(${fuzzy}, lower(c."name")) DESC,
      c."sortOrder" ASC, c."name" ASC
    LIMIT ${limit}`;
}

export type BestsellerStatRow = {
  slug: string;
  unitsSold: number;
  reviewCount: number;
  averageRating: number | null;
};

/**
 * Per published product (ADR-033): units sold in the last `days` days, and published review
 * count + average. Sold = order items of orders that went through (confirmed onwards),
 * excluding cancelled, unpaid and returned orders.
 */
export async function queryBestsellerStats(days: number): Promise<BestsellerStatRow[]> {
  return prisma.$queryRaw<BestsellerStatRow[]>`
    SELECT
      p."slug",
      COALESCE(s."units", 0)::int AS "unitsSold",
      COALESCE(r."count", 0)::int AS "reviewCount",
      r."average"::float AS "averageRating"
    FROM "Product" p
    LEFT JOIN (
      SELECT pv."productId", SUM(oi."quantity") AS "units"
      FROM "OrderItem" oi
      JOIN "Order" o ON o."id" = oi."orderId"
      JOIN "ProductVariant" pv ON pv."id" = oi."variantId"
      WHERE o."status" IN ('CONFIRMED', 'PROCESSING', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'RETURN_REQUESTED')
        AND o."createdAt" >= NOW() - make_interval(days => ${days}::int)
      GROUP BY pv."productId"
    ) s ON s."productId" = p."id"
    LEFT JOIN (
      SELECT "productId", COUNT(*) AS "count", AVG("rating") AS "average"
      FROM "Review"
      WHERE "status" = 'PUBLISHED' AND "verifiedPurchase" = true
      GROUP BY "productId"
    ) r ON r."productId" = p."id"
    WHERE p."status" = 'PUBLISHED'`;
}
