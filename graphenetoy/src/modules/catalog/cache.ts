import "server-only";
import { revalidateTag } from "next/cache";

/**
 * Cache tags for catalogue reads (RFC §11.1). Only public fields are cached; stock is
 * always read live. Every admin mutation must call `revalidateCatalog()` with what it
 * touched, so prices and content don't wait for the TTL.
 */

export const catalogTags = {
  all: "catalog",
  categories: "catalog:categories",
  brands: "catalog:brands",
  /** Newest published toys with photos (landing hero). */
  newArrivals: "catalog:new-arrivals",
  /** Units sold + review stats behind the bestseller ranking (ADR-033). */
  bestsellers: "catalog:bestsellers",
  /** The toys, categories and age photos shown on the landing page, header menus and footer. */
  storefront: "catalog:storefront",
  product: (slug: string) => `catalog:product:${slug}`,
} as const;

/** Lifetime for cached catalogue content. Tags make edits visible sooner. */
export const catalogCacheLife = { stale: 60, revalidate: 300, expire: 3600 } as const;

/**
 * `{ expire: 0 }`: the next read refetches instead of serving the old entry, so a
 * changed price or an unpublished product is never shown after the edit commits.
 */
const IMMEDIATE = { expire: 0 };

export function revalidateCatalog(scope: { productSlugs?: string[]; categories?: boolean; brands?: boolean }) {
  for (const slug of scope.productSlugs ?? []) revalidateTag(catalogTags.product(slug), IMMEDIATE);
  // Category and brand product counts change with publishing, so they follow products too.
  if (scope.categories || scope.productSlugs?.length) revalidateTag(catalogTags.categories, IMMEDIATE);
  if (scope.brands || scope.productSlugs?.length) revalidateTag(catalogTags.brands, IMMEDIATE);
  if (scope.productSlugs?.length) {
    revalidateTag(catalogTags.newArrivals, IMMEDIATE);
    revalidateTag(catalogTags.storefront, IMMEDIATE);
  }
}
