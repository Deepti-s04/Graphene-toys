export type RatingSummary = {
  /** Mean of published ratings, one decimal; 0 when there are none. */
  average: number;
  count: number;
  /** Number of published reviews per star, 5 down to 1. */
  histogram: Record<1 | 2 | 3 | 4 | 5, number>;
};

export type ReviewDto = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  /** First name and last initial only ("Isha K."). */
  author: string;
  verifiedPurchase: boolean;
  createdAt: string;
  edited: boolean;
  mine: boolean;
};

export type ReviewPage = { items: ReviewDto[]; total: number; hasMore: boolean };
