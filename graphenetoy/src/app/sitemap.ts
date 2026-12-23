import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/seo";
import { listSitemapCategories, listSitemapProducts } from "@/modules/catalog/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([listSitemapProducts(), listSitemapCategories()]);
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/shop"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/new-arrivals"), changeFrequency: "daily", priority: 0.8 },
    { url: absoluteUrl("/bestsellers"), changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/gifts"), changeFrequency: "monthly", priority: 0.7 },
    ...categories.map((c) => ({ url: absoluteUrl(`/shop?category=${encodeURIComponent(c.slug)}`), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...products.map((p) => ({ url: absoluteUrl(`/shop/${p.slug}`), lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
