import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  async redirects() {
    return [
      // The sample-data toy page was replaced by the catalogue product page (ADR-020).
      // Sample toy ids are the catalogue slugs.
      { source: "/toys/:id", destination: "/shop/:id", permanent: true },
    ];
  },
  images: {
    // 75 is the default; 90 for the larger review-wheel product shots.
    qualities: [75, 90],
  },
  turbopack: {
    // Pin the root: a stray package-lock.json in a parent folder otherwise confuses root detection.
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
