"use server";

import { headers } from "next/headers";
import { z } from "zod";

import { getBagVariants } from "@/modules/catalog/service";
import type { BagVariantDto } from "@/modules/catalog/types";
import { AppError } from "@/server/api/errors";
import { clientIpFromHeaders, enforceRateLimit } from "@/server/rate-limit";

// Public endpoint (rule 7): validate, rate limit, then read. Read-only, no session needed:
// it returns the same public price/stock data as the product page.

const variantIdsSchema = z.array(z.string().min(1).max(64)).max(50);

export type CheckBagResult = { ok: true; lines: BagVariantDto[] } | { ok: false; message: string };

/** Live price, stock and details for the variants in the browser bag. */
export async function checkBag(variantIds: unknown): Promise<CheckBagResult> {
  const parsed = variantIdsSchema.safeParse(variantIds);
  if (!parsed.success) return { ok: false, message: "Your bag couldn't be read. Try removing an item." };

  try {
    await enforceRateLimit("catalog.read", clientIpFromHeaders(await headers()));
    return { ok: true, lines: await getBagVariants([...new Set(parsed.data)]) };
  } catch (error) {
    if (error instanceof AppError && error.code === "RATE_LIMITED") {
      return { ok: false, message: "Too many requests. Wait a moment and refresh." };
    }
    console.error("[checkout] checkBag failed", error);
    return { ok: false, message: "We couldn't check prices right now. Refresh to try again." };
  }
}
