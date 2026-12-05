import { AGE_GROUPS, AGE_GROUP_KEYS, type AgeGroup } from "@/modules/catalog/constants";

/**
 * Filter and sort options for /shop, shared by the server page and the client filters.
 * Prices are paise, like the API (₹1 = 100 paise).
 */

export const SHOP_PAGE_SIZE = 12;

export const PRICE_RANGES = [
  { id: "under-500", label: "Under ₹500", min: undefined, max: 49_999 },
  { id: "500-1000", label: "₹500 – ₹1,000", min: 50_000, max: 99_999 },
  { id: "1000-2500", label: "₹1,000 – ₹2,500", min: 100_000, max: 249_999 },
  { id: "2500-5000", label: "₹2,500 – ₹5,000", min: 250_000, max: 499_999 },
  { id: "over-5000", label: "₹5,000 & above", min: 500_000, max: undefined },
] as const;

export type PriceRangeId = (typeof PRICE_RANGES)[number]["id"];

export function priceRangeById(id: string | null | undefined) {
  return PRICE_RANGES.find((range) => range.id === id);
}

export const SHOP_SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name_asc", label: "Name: A to Z" },
] as const;

/** Shown only while there's a search term. */
export const RELEVANCE_SORT = { value: "relevance", label: "Best match" } as const;

export const AGE_OPTIONS: { value: AgeGroup; label: string }[] = AGE_GROUP_KEYS.map((key) => ({
  value: key,
  label: `${AGE_GROUPS[key].label} yrs`,
}));

/** "Ages 3–5", "Ages 6+", "All ages". */
export function ageLabel(min: number | null, max: number | null): string {
  if (min === null && max === null) return "All ages";
  if (max === null || max >= 99) return `Ages ${min ?? 0}+`;
  return `Ages ${min ?? 0}–${max}`;
}
