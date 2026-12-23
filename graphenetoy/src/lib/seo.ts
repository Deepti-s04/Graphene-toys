import "server-only";

import { getEnv } from "@/lib/env";

// One place for the store's public identity and absolute URLs (SEO, social cards, sitemap).

export const SITE_NAME = "Graphene Toys";
export const SITE_TAGLINE = "Toys for every age, delivered across India";
export const SITE_DESCRIPTION =
  "Graphene Toys is an Indian online toy store: RC cars, die-cast models, building blocks, plush, puzzles and art kits, sorted by age, with bulk discounts for return gifts and cash on delivery.";

/** The site's public origin with no trailing slash, e.g. https://graphenetoys.in. */
export function siteOrigin(): string {
  return getEnv().BETTER_AUTH_URL.replace(/\/+$/, "");
}

/** An absolute URL on this site. */
export function absoluteUrl(path = "/"): string {
  return `${siteOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
}
