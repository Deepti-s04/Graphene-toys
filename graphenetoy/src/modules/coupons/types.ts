/** A coupon as the shopper sees it. */
export type Offer = {
  code: string;
  title: string;
  description: string | null;
  expiresAt: string | null;
  minSubtotalPaise: number;
  /** Usable right now for the bag it was checked against. */
  eligible: boolean;
  /** Why not, when it isn't. */
  reason: string | null;
  /** What it would take off the bag (0 when there's no bag to price). */
  discountPaise: number;
};

export type AppliedCoupon = { code: string; title: string; discountPaise: number };
