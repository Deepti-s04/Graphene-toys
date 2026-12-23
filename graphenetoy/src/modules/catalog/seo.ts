import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { prisma } from "@/lib/prisma";
import { catalogCacheLife, catalogTags } from "@/modules/catalog/cache";
import { LISTABLE_PRODUCT, getCategoryTree } from "@/modules/catalog/service";
import type { CategoryNode } from "@/modules/catalog/types";

// Public URLs for the sitemap: every listed toy and every category that has toys.

export type SitemapProduct = { slug: string; updatedAt: Date };
export type SitemapCategory = { slug: string; name: string };

export async function listSitemapProducts(): Promise<SitemapProduct[]> {
  "use cache";
  cacheTag(catalogTags.all);
  cacheLife(catalogCacheLife);
  return prisma.product.findMany({
    where: LISTABLE_PRODUCT,
    select: { slug: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
    take: 50_000, // the sitemap protocol's per-file limit
  });
}

export async function listSitemapCategories(): Promise<SitemapCategory[]> {
  const walk = (nodes: CategoryNode[]): SitemapCategory[] =>
    nodes.flatMap((n) => [...(n.productCount > 0 && n.slug !== "uncategorised" ? [{ slug: n.slug, name: n.name }] : []), ...walk(n.children)]);
  return walk(await getCategoryTree());
}
