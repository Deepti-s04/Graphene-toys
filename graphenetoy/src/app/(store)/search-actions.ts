"use server";

import { headers } from "next/headers";
import { suggestSearch } from "@/modules/catalog/service";
import type { SearchSuggestions } from "@/modules/catalog/types";
import { clientIpFromHeaders, enforceRateLimit } from "@/server/rate-limit";

// Header search suggestions (ADR-032), called from the browser as the shopper types.
// Public catalogue data only; shares the "catalog.search" limit with GET /api/products.
// Any failure (rate limit included) just shows no suggestions: Enter still opens /shop?q=.

const EMPTY: SearchSuggestions = { types: [], products: [] };

export async function searchSuggestions(query: unknown): Promise<SearchSuggestions> {
  if (typeof query !== "string") return EMPTY;
  const q = query.trim();
  if (q.length < 2 || q.length > 100) return EMPTY;
  try {
    await enforceRateLimit("catalog.search", clientIpFromHeaders(await headers()));
    return await suggestSearch(q);
  } catch {
    return EMPTY;
  }
}
