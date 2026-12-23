import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  async headers() {
    // Baseline hardening for every response. A Content-Security-Policy is deliberately not
    // set yet: Razorpay Checkout, Google Maps and inline styles need a tested allow-list.
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Location is used by address autofill and the weather mood; nothing else is.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(self)" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // The sample-data toy page was replaced by the catalogue product page (ADR-020).
      // Sample toy ids are the catalogue slugs.
      { source: "/toys/:id", destination: "/shop/:id", permanent: true },
    ];
  },
  images: {
    // Photos live on Cloudinary, which resizes and picks the format itself (src/lib/image-loader.ts).
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
    // 75 is the default; 90 for the larger review-wheel product shots.
    qualities: [75, 90],
    // Fewer widths = a much shorter srcset on every <img> (the landing page has ~120 of them).
    // Cloudinary cuts each size on demand, so nothing is lost but markup.
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [96, 192, 384],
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
