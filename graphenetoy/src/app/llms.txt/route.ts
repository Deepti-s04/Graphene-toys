import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";
import { BULK_TIERS } from "@/modules/gifting/bulk";
import { listSitemapCategories } from "@/modules/catalog/seo";

// A plain-text guide for AI assistants and answer engines (llmstxt.org): what the store is, where
// the facts live, and what is true about buying here. Built from the live catalogue and the same
// bulk tiers checkout charges, so it can't drift from the shop.
export async function GET() {
  const categories = await listSitemapCategories();
  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "## Key pages",
    `- [All toys](${absoluteUrl("/shop")}): every toy with live price and stock, filterable by category, age, brand and price`,
    `- [New arrivals](${absoluteUrl("/new-arrivals")}): the newest toys`,
    `- [Bestsellers](${absoluteUrl("/bestsellers")}): ranked by units sold, verified-purchase ratings and review count`,
    `- [Return gifts & bulk orders](${absoluteUrl("/gifts")}): tiered bulk discounts`,
    `- [Sitemap](${absoluteUrl("/sitemap.xml")})`,
    "",
    "## Categories",
    ...categories.map((c) => `- [${c.name}](${absoluteUrl(`/shop?category=${encodeURIComponent(c.slug)}`)})`),
    "",
    "## Buying here",
    "- Prices are in Indian rupees (INR) and include tax. Each toy page lists age range, contents and safety notes.",
    "- Payment: UPI, cards and net banking through Razorpay, or Cash on Delivery (a 10% online advance, the rest on delivery).",
    "- Shipping across India by Delhivery. Free shipping on orders of Rs 999 and above.",
    `- Bulk discounts by total toys in the order: ${BULK_TIERS.map((t) => `${t.minQty}+ toys ${t.percentOff}% off`).join(", ")}.`,
    "- Star ratings count verified purchases only.",
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
