import "server-only";

import type { Prisma } from "@/generated/prisma/client";

// Whether a toy may go live. Used by the single Publish button and by the bulk publish and CSV import,
// so every way of publishing applies the same rules.

/** Prices at or below this are the ₹1 placeholder from the stock import. */
export const PLACEHOLDER_PRICE_PAISE = 100;
export const UNCATEGORISED_SLUG = "uncategorised";

/** For each toy that can't be published: its name and why (no active option, price not set, no photo, uncategorised). */
export async function notReadyReasons(tx: Prisma.TransactionClient, ids: string[]): Promise<Map<string, { name: string; reason: string }>> {
  const products = await tx.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      category: { select: { slug: true } },
      _count: { select: { images: true } },
      variants: { where: { isActive: true }, select: { sellingPricePaise: true } },
    },
  });
  const out = new Map<string, { name: string; reason: string }>();
  for (const p of products) {
    const reason =
      p.variants.length === 0 ? "no active option"
      : p.variants.some((v) => v.sellingPricePaise <= PLACEHOLDER_PRICE_PAISE) ? "price not set"
      : p._count.images === 0 ? "no photo"
      : p.category.slug === UNCATEGORISED_SLUG ? "still uncategorised"
      : null;
    if (reason) out.set(p.id, { name: p.name, reason });
  }
  return out;
}
