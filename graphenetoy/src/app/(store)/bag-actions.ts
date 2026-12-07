"use server";

import { headers } from "next/headers";
import { z } from "zod";

import type { BagItem } from "@/components/storefront/bag-store";
import { getBagVariants, getProductBySlug } from "@/modules/catalog/service";
import { AppError } from "@/server/api/errors";
import { clientIpFromHeaders, enforceRateLimit } from "@/server/rate-limit";

// Public endpoint (rule 7): validate, rate limit, then read. Read-only, no session needed.
// Lets landing-page cards (sample-data design) put the real catalogue variant in the bag,
// so checkout can sell it, instead of the old sample-only preview line.

const slugSchema = z.string().trim().min(1).max(120).regex(/^[a-z0-9-]+$/);

export type BagItemForProductResult =
  /** One option and in stock: add this to the bag. */
  | { ok: true; kind: "item"; item: BagItem }
  /** Several options: the shopper has to pick one on the product page. */
  | { ok: true; kind: "options"; href: string }
  | { ok: true; kind: "sold_out" }
  | { ok: false; message: string };

export async function bagItemForProduct(slug: unknown): Promise<BagItemForProductResult> {
  const parsed = slugSchema.safeParse(slug);
  if (!parsed.success) return { ok: false, message: "That toy couldn't be found." };

  try {
    await enforceRateLimit("catalog.read", clientIpFromHeaders(await headers()));

    const product = await getProductBySlug(parsed.data);
    if (product.variants.length > 1) return { ok: true, kind: "options", href: `/shop/${product.slug}` };

    const [line] = await getBagVariants(product.variants.map((variant) => variant.id));
    if (!line || line.maxQty <= 0) return { ok: true, kind: "sold_out" };

    return {
      ok: true,
      kind: "item",
      item: {
        id: line.variantId,
        name: line.optionLabel ? `${line.productName} (${line.optionLabel})` : line.productName,
        pricePaise: line.price.pricePaise,
        image: line.image?.url ?? null,
        maxQty: line.maxQty,
      },
    };
  } catch (error) {
    if (error instanceof AppError) {
      if (error.code === "RATE_LIMITED") return { ok: false, message: "Too many requests. Wait a moment and try again." };
      if (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR") {
        return { ok: false, message: "This toy isn't in the shop right now." };
      }
    }
    console.error("[bag] bagItemForProduct failed", error);
    return { ok: false, message: "We couldn't add that right now. Please try again." };
  }
}
