/**
 * Catalogue constants shared by server and browser code (no Zod, so client bundles
 * stay small).
 */

/** Shopping age bands. A toy belongs to every band its age range overlaps. */
export const AGE_GROUPS = {
  "0-2": { min: 0, max: 2, label: "0–2" },
  "3-5": { min: 3, max: 5, label: "3–5" },
  "6-8": { min: 6, max: 8, label: "6–8" },
  "9-12": { min: 9, max: 12, label: "9–12" },
  "13+": { min: 13, max: 99, label: "13+" },
} as const;
export type AgeGroup = keyof typeof AGE_GROUPS;
export const AGE_GROUP_KEYS = Object.keys(AGE_GROUPS) as AgeGroup[];

export const PRODUCT_SORTS = ["relevance", "newest", "price_asc", "price_desc", "name_asc"] as const;

/** Most units of one variant a shopper can put in the bag. Was 10; raised for bulk and
 *  return-gift orders (ADR-035). Stock is still the real cap. */
export const MAX_LINE_QTY = 500;
