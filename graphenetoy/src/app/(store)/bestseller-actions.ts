"use server";

import { headers } from "next/headers";
import type { BestsellerStats } from "@/modules/catalog/bestsellers";
import { getBestsellerStats } from "@/modules/catalog/service";
import { clientIpFromHeaders, enforceRateLimit } from "@/server/rate-limit";

// Bestseller stats for the header menu and /bestsellers (ADR-033): units sold and review
// figures per toy, aggregates only. Called from the browser so those pages stay static.
// Any failure returns {}, and the ranking falls back to the sample ratings and reviews.

export async function bestsellerStats(): Promise<BestsellerStats> {
  try {
    await enforceRateLimit("catalog.read", clientIpFromHeaders(await headers()));
    return await getBestsellerStats();
  } catch {
    return {};
  }
}
