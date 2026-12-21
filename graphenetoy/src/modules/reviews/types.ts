export type RatingSummary = {
  /** Mean of the verified-purchase ratings, one decimal; 0 when there are none. */
  average: number;
  /** Verified-purchase ratings: the ones the average and the breakdown are made from. */
  count: number;
  /** Verified-purchase ratings per star, 5 down to 1. */
  histogram: Record<1 | 2 | 3 | 4 | 5, number>;
  /** Published reviews from shoppers who haven't bought the toy: shown, but not in the rating. */
  unverified: number;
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
