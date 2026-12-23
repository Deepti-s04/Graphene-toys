import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/seo";

// Crawlers (including AI answer engines) may read the storefront. Private areas, APIs, and
// filter/sort/search URLs are kept out; the sitemap lists the pages worth indexing.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/account", "/checkout", "/api/", "/login", "/signup", "/reset-password", "/*?*sort=", "/*?*page=", "/*?*q=", "/*?*price=", "/*?*inStock=", "/*?*brand=", "/*?*age="],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
