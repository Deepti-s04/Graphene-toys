import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/server/api/errors";
import { catalogCacheLife, catalogTags } from "./cache";
import {
  activeCategoryExists,
  countProductsByAgeGroup,
  queryProductCards,
  queryBestsellerStats,
  querySearchTypes,
  type ProductCardRow,
} from "./queries";
import type { AgeGroup } from "./schemas";
import type { ProductListQuery } from "./schemas";
import { MAX_LINE_QTY } from "./constants";
import { BESTSELLER_WINDOW_DAYS, type BestsellerStats } from "./bestsellers";
import type {
  Availability,
  BagVariantDto,
  BrandDto,
  CategoryNode,
  CategoryRef,
  Money,
  ProductCard,
  ProductDetail,
  ProductListResponse,
  ProductSort,
  SearchSuggestions,
  VariantDto,
  NewArrival,
} from "./types";

/**
 * Catalog service (RFC §5.3 "catalog"). Route Handlers and Server Components both call
 * these; neither talks to Prisma for catalogue data directly.
 *
 * Freshness rules (RFC §11.1, §9.1):
 * - Listing/search: never cached. Query shapes are near-unique per request, so a cache
 *   would rarely hit, and results must reflect live stock.
 * - Product content, category tree, brands: cached with tags (`catalogTags`); admin
 *   edits expire them immediately. Public fields only.
 * - Stock: always read live from PostgreSQL and merged after the cache. Never cached.
 */

/** At or below this many sellable units, show "Only N left". */
export const LOW_STOCK_THRESHOLD = 5;

export function availabilityOf(available: number): Availability {
  if (available <= 0) return { status: "out_of_stock", stockLeft: null };
  if (available <= LOW_STOCK_THRESHOLD) return { status: "low_stock", stockLeft: available };
  return { status: "in_stock", stockLeft: null };
}

function money(pricePaise: number, mrpPaise: number, currency: string): Money {
  const discountPercent =
    mrpPaise > pricePaise && mrpPaise > 0 ? Math.floor(((mrpPaise - pricePaise) * 100) / mrpPaise) : 0;
  return { pricePaise, mrpPaise: Math.max(mrpPaise, pricePaise), discountPercent, currency };
}

// ---------------------------------------------------------------------------
// Listing and search
// ---------------------------------------------------------------------------

export async function listProducts(query: ProductListQuery): Promise<ProductListResponse> {
  // "relevance" needs a search query to rank by; without one, newest first.
  const sort: ProductSort = query.sort === "relevance" || !query.sort ? (query.q ? "relevance" : "newest") : query.sort;

  if (query.category && !(await activeCategoryExists(query.category))) {
    throw notFound("Category");
  }

  const { rows, total } = await queryProductCards(query, sort);
  const ratings = await ratingsFor(rows.map((row) => row.id));
  return {
    items: rows.map((row) => {
      const card = toProductCard(row);
      const rating = ratings.get(row.id);
      return rating ? { ...card, rating } : card;
    }),
    page: query.page,
    pageSize: query.pageSize,
    total,
    totalPages: Math.ceil(total / query.pageSize),
    sort,
  };
}

/** Average stars and count of published verified-purchase reviews for the cards on one page (one grouped query). */
async function ratingsFor(productIds: string[]): Promise<Map<string, { average: number; count: number }>> {
  const map = new Map<string, { average: number; count: number }>();
  if (productIds.length === 0) return map;
  const groups = await prisma.review.groupBy({
    by: ["productId"],
    where: { productId: { in: productIds }, status: "PUBLISHED", verifiedPurchase: true },
    _avg: { rating: true },
    _count: { _all: true },
  });
  for (const group of groups) {
    map.set(group.productId, { average: Math.round((group._avg.rating ?? 0) * 10) / 10, count: group._count._all });
  }
  return map;
}

/**
 * Header search suggestions (ADR-032): up to 3 types (categories) and 5 toys, using the same
 * fuzzy name/type search as the shop listing, so a suggestion never disagrees with
 * "See all results". Live, never cached.
 */
export async function suggestSearch(text: string): Promise<SearchSuggestions> {
  const q = text.trim().slice(0, 100);
  if (!q) return { types: [], products: [] };
  const [types, { rows }] = await Promise.all([
    querySearchTypes(q, 3),
    queryProductCards({ q, page: 1, pageSize: 5 }, "relevance"),
  ]);
  return {
    types,
    products: rows.map((row) => {
      const card = toProductCard(row);
      return {
        slug: card.slug,
        name: card.name,
        categoryName: card.category.name,
        pricePaise: card.price.pricePaise,
        priceVaries: card.priceVaries,
        image: card.image ? { url: card.image.url, alt: card.image.alt } : null,
      };
    }),
  };
}

function toProductCard(row: ProductCardRow): ProductCard {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortDescription: row.shortDescription,
    amazonAsin: row.amazonAsin,
    category: { slug: row.categorySlug, name: row.categoryName },
    brand: row.brandSlug && row.brandName ? { slug: row.brandSlug, name: row.brandName } : null,
    ageMin: row.ageMin,
    ageMax: row.ageMax,
    price: money(row.minPrice, row.mrpPaise, row.currency),
    priceVaries: row.maxPrice > row.minPrice,
    variantId: row.variantId,
    variantCount: row.variantCount,
    availability: availabilityOf(row.available),
    image: row.imageUrl
      ? { url: row.imageUrl, alt: row.imageAlt ?? row.name, width: row.imageWidth, height: row.imageHeight }
      : null,
  };
}

// ---------------------------------------------------------------------------
// Product detail
// ---------------------------------------------------------------------------

/** ProductDetail minus live stock: the part that is safe to cache. */
type ProductContent = Omit<ProductDetail, "variants" | "availability"> & {
  variants: Omit<VariantDto, "availability">[];
};

export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  const content = await getProductContent(slug);
  if (!content) throw notFound("Product");

  const stock = await prisma.inventory.findMany({
    where: { variantId: { in: content.variants.map((variant) => variant.id) } },
    select: { variantId: true, onHand: true, reserved: true },
  });
  const availableByVariant = new Map(stock.map((row) => [row.variantId, Math.max(row.onHand - row.reserved, 0)]));

  const variants = content.variants.map((variant) => ({
    ...variant,
    availability: availabilityOf(availableByVariant.get(variant.id) ?? 0),
  }));
  const totalAvailable = variants.reduce((sum, variant) => sum + (availableByVariant.get(variant.id) ?? 0), 0);

  return { ...content, variants, availability: availabilityOf(totalAvailable) };
}

/**
 * Title, description and photos for a product page's <head>: cached content only, no live
 * stock read, so metadata can be prerendered. Null if unknown or unpublished.
 */
export async function getProductMeta(
  slug: string,
): Promise<Pick<ProductContent, "name" | "shortDescription" | "description" | "images"> | null> {
  const content = await getProductContent(slug);
  return content
    ? { name: content.name, shortDescription: content.shortDescription, description: content.description, images: content.images }
    : null;
}

async function getProductContent(slug: string): Promise<ProductContent | null> {
  "use cache";
  cacheTag(catalogTags.all, catalogTags.product(slug));
  cacheLife(catalogCacheLife);

  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
      category: { isActive: true },
      OR: [{ brandId: null }, { brand: { isActive: true } }],
    },
    include: {
      category: { select: { id: true, slug: true, name: true, parentId: true } },
      brand: { select: { slug: true, name: true } },
      images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }] },
      variants: { where: { isActive: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  });
  if (!product || product.variants.length === 0) return null;

  const variants = product.variants.map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    name: variant.name,
    attributes: toAttributes(variant.attributes),
    price: money(variant.sellingPricePaise, variant.mrpPaise, variant.currency),
  }));
  const prices = variants.map((variant) => variant.price.pricePaise);

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    shortDescription: product.shortDescription,
    amazonAsin: product.amazonAsin,
    description: product.description,
    highlights: stringList(product.highlights),
    playSteps: stringList(product.playSteps),
    boxContents: stringList(product.boxContents),
    specifications: Array.isArray(product.specifications)
      ? product.specifications.flatMap((item) =>
          item && typeof item === "object" && !Array.isArray(item) &&
          typeof item.label === "string" && typeof item.value === "string"
            ? [{ label: item.label, value: item.value }]
            : [],
        )
      : [],
    safetyNotes: stringList(product.safetyNotes),
    ageMin: product.ageMin,
    ageMax: product.ageMax,
    category: { slug: product.category.slug, name: product.category.name },
    breadcrumbs: await categoryPath(product.category),
    brand: product.brand,
    images: product.images.map((image) => ({
      url: image.imageUrl,
      alt: image.altText ?? product.name,
      width: image.width,
      height: image.height,
      variantId: image.variantId,
    })),
    variants,
    options: variantOptions(variants.map((variant) => variant.attributes)),
    priceRange: { minPaise: Math.min(...prices), maxPaise: Math.max(...prices), currency: variants[0].price.currency },
    updatedAt: product.updatedAt.toISOString(),
  };
}

/** Root → leaf. Bounded walk so a bad parent loop can't hang the request. */
async function categoryPath(leaf: { slug: string; name: string; parentId: string | null }): Promise<CategoryRef[]> {
  const path: CategoryRef[] = [{ slug: leaf.slug, name: leaf.name }];
  let parentId = leaf.parentId;
  for (let depth = 0; parentId && depth < 6; depth++) {
    const parent = await prisma.category.findUnique({
      where: { id: parentId },
      select: { slug: true, name: true, parentId: true },
    });
    if (!parent) break;
    path.unshift({ slug: parent.slug, name: parent.name });
    parentId = parent.parentId;
  }
  return path;
}

/** A JSON column that should hold string[]; anything else is ignored. */
function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];
}

function toAttributes(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") out[key] = String(raw);
  }
  return out;
}

/** Attribute names that actually vary between variants, with their values in order. */
function variantOptions(all: Record<string, string>[]): Record<string, string[]> {
  const values = new Map<string, string[]>();
  for (const attributes of all) {
    for (const [key, value] of Object.entries(attributes)) {
      const list = values.get(key) ?? [];
      if (!list.includes(value)) list.push(value);
      values.set(key, list);
    }
  }
  return Object.fromEntries([...values].filter(([, list]) => list.length > 1));
}

// ---------------------------------------------------------------------------
// Bag / checkout
// ---------------------------------------------------------------------------

/**
 * Live snapshot of the variants in a shopper's bag. Uncached: the checkout review must
 * show today's price and stock (RFC §4.3, §9.1). Order of the input is kept; unknown or
 * no-longer-sellable ids are dropped so the UI can flag them.
 */
export async function getBagVariants(variantIds: string[]): Promise<BagVariantDto[]> {
  if (variantIds.length === 0) return [];

  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds }, isActive: true, product: LISTABLE_PRODUCT },
    include: {
      inventory: { select: { onHand: true, reserved: true } },
      images: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], take: 1 },
      product: {
        select: {
          slug: true,
          name: true,
          images: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }], take: 1 },
          _count: { select: { variants: { where: { isActive: true } } } },
        },
      },
    },
  });

  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  return variantIds.flatMap((id) => {
    const variant = byId.get(id);
    if (!variant) return [];
    const available = Math.max((variant.inventory?.onHand ?? 0) - (variant.inventory?.reserved ?? 0), 0);
    const image = variant.images[0] ?? variant.product.images[0] ?? null;
    const attributes = Object.values(toAttributes(variant.attributes));
    const optionLabel =
      variant.product._count.variants > 1 ? attributes.join(" · ") || variant.name || null : null;
    return [
      {
        variantId: variant.id,
        productSlug: variant.product.slug,
        productName: variant.product.name,
        optionLabel,
        sku: variant.sku,
        image: image
          ? { url: image.imageUrl, alt: image.altText ?? variant.product.name, width: image.width, height: image.height }
          : null,
        price: money(variant.sellingPricePaise, variant.mrpPaise, variant.currency),
        availability: availabilityOf(available),
        maxQty: Math.min(available, MAX_LINE_QTY),
      },
    ];
  });
}

// ---------------------------------------------------------------------------
// Categories and brands
// ---------------------------------------------------------------------------

/** Published products that can be bought (≥1 active variant) in active categories/brands. */
export const LISTABLE_PRODUCT: Prisma.ProductWhereInput = {
  status: "PUBLISHED",
  variants: { some: { isActive: true } },
  category: { isActive: true },
  OR: [{ brandId: null }, { brand: { isActive: true } }],
};

export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheTag(catalogTags.all, catalogTags.categories);
  cacheLife(catalogCacheLife);

  const [categories, counts] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, slug: true, name: true, description: true, parentId: true },
    }),
    prisma.product.groupBy({ by: ["categoryId"], where: LISTABLE_PRODUCT, _count: { id: true } }),
  ]);

  const nodes = new Map<string, CategoryNode & { parentId: string | null }>(
    categories.map((category) => [category.id, { ...category, productCount: 0, children: [] }]),
  );
  const roots: CategoryNode[] = [];
  for (const node of nodes.values()) {
    if (node.parentId === null) roots.push(node);
    // A category under an inactive parent is hidden along with it.
    else nodes.get(node.parentId)?.children.push(node);
  }

  // Each count is added to its category and all ancestors.
  for (const { categoryId, _count } of counts) {
    let node = nodes.get(categoryId);
    for (let depth = 0; node && depth < 6; depth++) {
      node.productCount += _count.id;
      node = node.parentId ? nodes.get(node.parentId) : undefined;
    }
  }

  // Rebuild without the internal parentId so the response matches CategoryNode.
  const strip = (node: CategoryNode): CategoryNode => ({
    id: node.id,
    slug: node.slug,
    name: node.name,
    description: node.description,
    productCount: node.productCount,
    children: node.children.map(strip),
  });
  return roots.map(strip);
}

export async function listBrands(): Promise<BrandDto[]> {
  "use cache";
  cacheTag(catalogTags.all, catalogTags.brands);
  cacheLife(catalogCacheLife);

  const [brands, counts] = await Promise.all([
    prisma.brand.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, slug: true, name: true, logoUrl: true },
    }),
    prisma.product.groupBy({
      by: ["brandId"],
      where: { ...LISTABLE_PRODUCT, brandId: { not: null } },
      _count: { id: true },
    }),
  ]);
  const countByBrand = new Map(counts.map((row) => [row.brandId, row._count.id]));

  return brands.map(({ id, ...brand }) => ({ ...brand, productCount: countByBrand.get(id) ?? 0 }));
}

/** Toys per age band for the home page. Cached like the category tree. */
export async function getAgeGroupCounts(): Promise<Record<AgeGroup, number>> {
  "use cache";
  cacheTag(catalogTags.all, catalogTags.categories);
  cacheLife(catalogCacheLife);
  return countProductsByAgeGroup();
}

// ---------------------------------------------------------------------------
// New arrivals (landing hero)
// ---------------------------------------------------------------------------

/**
 * The newest published toys that have a photo, for the landing hero. Public content only
 * (no price or stock), so it is cached; publishing or editing a product refreshes it.
 */
export async function getNewArrivals(limit = 12): Promise<NewArrival[]> {
  "use cache";
  cacheTag(catalogTags.all, catalogTags.newArrivals);
  cacheLife(catalogCacheLife);

  const { rows } = await queryProductCards({ page: 1, pageSize: Math.min(limit * 2, 48) }, "newest");
  return rows
    .filter((row) => row.imageUrl)
    .slice(0, limit)
    .map((row) => ({
      slug: row.slug,
      name: row.name,
      categoryName: row.categoryName,
      image: { url: row.imageUrl!, alt: row.imageAlt ?? row.name },
    }));
}

// ---------------------------------------------------------------------------
// Bestsellers (header menu, /bestsellers)
// ---------------------------------------------------------------------------

/**
 * Units sold (last BESTSELLER_WINDOW_DAYS days) and published review stats per product slug,
 * for `rankBestsellers` (ADR-033). Aggregates only, no customer data, so it is cached;
 * new orders and reviews show up within the cache lifetime (about 5 minutes).
 */
export async function getBestsellerStats(): Promise<BestsellerStats> {
  "use cache";
  cacheTag(catalogTags.all, catalogTags.bestsellers);
  cacheLife(catalogCacheLife);

  const rows = await queryBestsellerStats(BESTSELLER_WINDOW_DAYS);
  return Object.fromEntries(
    rows.map((row) => [
      row.slug,
      { unitsSold: row.unitsSold, reviewCount: row.reviewCount, averageRating: row.averageRating },
    ]),
  );
}
