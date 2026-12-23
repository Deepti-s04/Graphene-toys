import type { StorefrontToy } from "./storefront-types";

/**
 * Bestseller ranking (ADR-033). Pure and browser-safe: the server supplies per-toy stats,
 * this file turns them into one score and an order. Three signals, sales weighted most:
 *
 *   score = 0.5 × sales + 0.3 × rating + 0.2 × review count      (each 0 to 1)
 *
 * - sales: units sold in the last BESTSELLER_WINDOW_DAYS days, log-scaled against the top
 *   seller, so one huge seller doesn't flatten everyone else.
 * - rating: Bayesian average, pulled toward RATING_PRIOR by RATING_PRIOR_WEIGHT phantom
 *   reviews, so a single 5★ review can't beat a hundred 4.8★ ones. Mapped 1★→0, 5★→1.
 * - review count: log-scaled against the most-reviewed toy.
 * A signal nobody has yet (e.g. no sales at all) is left out and the other weights share
 * its weight, so the order still means something.
 */

export const BESTSELLER_WINDOW_DAYS = 90;
const WEIGHTS = { sales: 0.5, rating: 0.3, reviews: 0.2 } as const;
const RATING_PRIOR = 4;
const RATING_PRIOR_WEIGHT = 10;

/** Live numbers for one toy, keyed by product slug (= StorefrontToy.id). */
export type BestsellerStat = { unitsSold: number; reviewCount: number; averageRating: number | null };
export type BestsellerStats = Record<string, BestsellerStat>;

/** A toy as shown in bestseller lists, with its units sold and score. */
export type RankedToy = StorefrontToy & { unitsSold: number; score: number };

export function rankBestsellers(toys: readonly StorefrontToy[], stats: BestsellerStats = {}): RankedToy[] {
  // Ratings and review counts are already the live, verified-purchase figures on each toy; the
  // stats add units sold. A toy nobody has reviewed has no rating (it isn't given a made-up one).
  const merged = toys.map((toy, index) => {
    const reviews = toy.reviews;
    const rating = toy.rating ? Number.parseFloat(toy.rating) || 0 : 0;
    return { toy, index, unitsSold: stats[toy.id]?.unitsSold ?? 0, reviews, rating };
  });

  const maxSold = Math.max(0, ...merged.map((m) => m.unitsSold));
  const maxReviews = Math.max(0, ...merged.map((m) => m.reviews));
  const active = {
    sales: maxSold > 0,
    rating: merged.some((m) => m.reviews > 0),
    reviews: maxReviews > 0,
  };
  const total = (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).reduce(
    (sum, key) => sum + (active[key] ? WEIGHTS[key] : 0),
    0,
  );

  return merged
    .map(({ toy, index, unitsSold, reviews, rating }) => {
      const sales = active.sales ? Math.log1p(unitsSold) / Math.log1p(maxSold) : 0;
      const bayes = (RATING_PRIOR * RATING_PRIOR_WEIGHT + rating * reviews) / (RATING_PRIOR_WEIGHT + reviews);
      const ratingScore = Math.min(1, Math.max(0, (bayes - 1) / 4));
      const reviewScore = active.reviews ? Math.log1p(reviews) / Math.log1p(maxReviews) : 0;
      const score = total
        ? ((active.sales ? WEIGHTS.sales * sales : 0) +
            (active.rating ? WEIGHTS.rating * ratingScore : 0) +
            (active.reviews ? WEIGHTS.reviews * reviewScore : 0)) /
          total
        : 0;
      return { toy: { ...toy, rating: reviews > 0 ? rating.toFixed(1) : null, reviews, unitsSold, score }, index };
    })
    // Ties (nothing sold or reviewed yet) keep the shop's own order: newest first.
    .sort(
      (a, b) =>
        b.toy.score - a.toy.score || b.toy.unitsSold - a.toy.unitsSold || b.toy.reviews - a.toy.reviews || a.index - b.index,
    )
    .map(({ toy }) => toy);
}
