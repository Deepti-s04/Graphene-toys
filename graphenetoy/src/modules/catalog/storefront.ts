import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { catalogCacheLife, catalogTags } from "./cache";
import { AGE_GROUP_KEYS, type AgeGroup } from "./constants";
import { queryProductCards } from "./queries";
import { getBestsellerStats, getCategoryTree } from "./service";
import { toyFitsAgeGroup, type StorefrontData, type StorefrontToy } from "./storefront-types";

// The landing page, header menus and footer read the real catalogue through this one cached
// function (public fields only; no stock). Publishing or editing a toy refreshes it.

/** Most toys sent to the browser with every page (the shop itself pages through the rest). */
export const STOREFRONT_TOY_LIMIT = 48;
/** Not a real shelf: where imported toys wait for a category. */
const HIDDEN_CATEGORY_SLUGS = new Set(["uncategorised"]);

export async function getStorefrontData(): Promise<StorefrontData> {
  "use cache";
  cacheTag(catalogTags.all, catalogTags.newArrivals, catalogTags.storefront);
  cacheLife(catalogCacheLife);

  const [{ rows, total }, stats, tree] = await Promise.all([
    queryProductCards({ page: 1, pageSize: STOREFRONT_TOY_LIMIT }, "newest"),
    getBestsellerStats(),
    getCategoryTree(),
  ]);

  const toys: StorefrontToy[] = rows
    .filter((row) => row.imageUrl)
    .map((row) => {
      const stat = stats[row.slug];
      const hasRating = stat && stat.reviewCount > 0 && stat.averageRating !== null;
      return {
        id: row.slug,
        name: row.name,
        category: row.categoryName,
        categorySlug: row.categorySlug,
        ageMin: row.ageMin,
        ageMax: row.ageMax,
        pricePaise: row.minPrice,
        rating: hasRating ? stat.averageRating!.toFixed(1) : null,
        reviews: hasRating ? stat.reviewCount : 0,
        description: row.shortDescription ?? "",
        image: row.imageUrl!,
        reelTag: row.categoryName,
      };
    });

  // Top-level categories that have toys, each with a photo of one of its toys.
  const categories = tree
    .filter((node) => node.productCount > 0 && !HIDDEN_CATEGORY_SLUGS.has(node.slug))
    .map((node) => {
      const slugs = new Set([node.slug, ...node.children.map((child) => child.slug)]);
      return {
        slug: node.slug,
        name: node.name,
        count: node.productCount,
        image: toys.find((toy) => slugs.has(toy.categorySlug))?.image ?? null,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const ages = Object.fromEntries(
    AGE_GROUP_KEYS.map((key: AgeGroup) => {
      const fits = toys.filter((toy) => toyFitsAgeGroup(toy, key));
      return [key, { count: fits.length, image: fits[0]?.image ?? null }];
    }),
  ) as StorefrontData["ages"];

  return { toys, total, categories, ages };
}
