import { AGE_GROUPS, AGE_GROUP_KEYS, type AgeGroup } from "./constants";

// What the landing page, header menus and footer show, read from the real catalogue
// (`storefront.ts`). Browser-safe: types and small pure helpers only.

/** One published toy as a card: only public fields, so the data can be cached and shared. */
export type StorefrontToy = {
  /** The product slug: the toy's page is /shop/<id>. */
  id: string;
  name: string;
  category: string;
  categorySlug: string;
  ageMin: number | null;
  ageMax: number | null;
  /** Cheapest option, in paise. */
  pricePaise: number;
  /** Average of verified-purchase reviews to one decimal, or null while there are none. */
  rating: string | null;
  reviews: number;
  /** A line about the toy for the card. */
  description: string;
  /** Cloudinary photo URL. */
  image: string;
  /** Short label for the hero carousel. */
  reelTag: string;
};

export type StorefrontCategory = {
  slug: string;
  name: string;
  /** Published toys in it (and its sub-categories). */
  count: number;
  /** A photo of one of its toys, or null. */
  image: string | null;
};

export type StorefrontData = {
  toys: StorefrontToy[];
  /** Published toys in the whole shop (the list above is capped). */
  total: number;
  categories: StorefrontCategory[];
  /** For each age band: how many of the listed toys fit it, and a photo of one. */
  ages: Record<AgeGroup, { count: number; image: string | null }>;
};

export const EMPTY_STOREFRONT_DATA: StorefrontData = {
  toys: [],
  total: 0,
  categories: [],
  ages: Object.fromEntries(AGE_GROUP_KEYS.map((key) => [key, { count: 0, image: null }])) as StorefrontData["ages"],
};

/** The age band a toy starts in (its colour), or null when no age is set. */
export function ageGroupOfMin(min: number | null): AgeGroup | null {
  if (min === null) return null;
  return AGE_GROUP_KEYS.find((key) => min <= AGE_GROUPS[key].max) ?? "13+";
}

/** True when the toy's age range overlaps the band. A toy with no age set fits none (it shows under "All ages"). */
export function toyFitsAgeGroup(toy: Pick<StorefrontToy, "ageMin" | "ageMax">, group: AgeGroup): boolean {
  if (toy.ageMin === null && toy.ageMax === null) return false;
  const band = AGE_GROUPS[group];
  const min = toy.ageMin ?? 0;
  const max = toy.ageMax ?? 99;
  return min <= band.max && max >= band.min;
}
