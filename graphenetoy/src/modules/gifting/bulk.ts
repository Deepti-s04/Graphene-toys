// Bulk / return-gift pricing: /gifts, the header's Gifts menu, and checkout. The tier comes
// from the TOTAL number of toys in the order (any mix of toys). Checkout charges it: the
// server-side priceOrder (src/modules/checkout/pricing.ts) applies these tiers (ADR-035).
// Perks other than free shipping (tags, wrapping, priority dispatch) are fulfilled by hand.

export type BulkTier = {
  /** Smallest total number of toys in the order that gets this tier. */
  minQty: number;
  /** Whole-number percent off the unit price. */
  percentOff: number;
  label: string;
  /** Extra perk unlocked at this tier. */
  perk: string;
  perkIcon: string;
};

export const BULK_TIERS: readonly BulkTier[] = [
  { minQty: 10, percentOff: 10, label: "Party pack", perk: "Free shipping on the whole order", perkIcon: "🚚" },
  { minQty: 25, percentOff: 15, label: "Class pack", perk: "Free personalised thank-you tags", perkIcon: "🏷️" },
  { minQty: 50, percentOff: 20, label: "Celebration crate", perk: "Free gift wrapping for every toy", perkIcon: "🎁" },
  { minQty: 100, percentOff: 25, label: "Mega gifting", perk: "Priority dispatch + a gifting helper", perkIcon: "⚡" },
];

export const MIN_BULK_QTY = BULK_TIERS[0].minQty;
export const MAX_BULK_QTY = 500;

/** The best tier reached at this quantity, or null below the first tier. */
export function tierFor(qty: number): BulkTier | null {
  let best: BulkTier | null = null;
  for (const tier of BULK_TIERS) if (qty >= tier.minQty) best = tier;
  return best;
}

/** The next tier above this quantity, or null at the top. */
export function nextTierAfter(qty: number): BulkTier | null {
  return BULK_TIERS.find((tier) => tier.minQty > qty) ?? null;
}

/** Discounted unit price in integer paise (rounded down to the rupee). */
export function bulkUnitPaise(unitPaise: number, qty: number): number {
  const tier = tierFor(qty);
  if (!tier) return unitPaise;
  const discounted = Math.floor((unitPaise * (100 - tier.percentOff)) / 100);
  return Math.floor(discounted / 100) * 100;
}

export type BulkQuote = {
  qty: number;
  unitPaise: number;
  bulkUnitPaise: number;
  totalPaise: number;
  regularTotalPaise: number;
  savedPaise: number;
  tier: BulkTier | null;
};

export function quote(unitPaise: number, qty: number): BulkQuote {
  const each = bulkUnitPaise(unitPaise, qty);
  return {
    qty,
    unitPaise,
    bulkUnitPaise: each,
    totalPaise: each * qty,
    regularTotalPaise: unitPaise * qty,
    savedPaise: (unitPaise - each) * qty,
    tier: tierFor(qty),
  };
}

export type GiftOccasion = { id: string; title: string; caption: string; emoji: string; image: string; suggestedQty: number };

export const GIFT_OCCASIONS: readonly GiftOccasion[] = [
  { id: "birthday", title: "Birthday return gifts", caption: "One for every little guest", emoji: "🎂", image: "/images/toys/alphabet-blocks.jpg", suggestedQty: 20 },
  { id: "school", title: "Class & school gifts", caption: "Whole-class sets, prize days", emoji: "🏫", image: "/images/toys/pastels.jpg", suggestedQty: 40 },
  { id: "festive", title: "Festive hampers", caption: "Diwali, Christmas, Eid", emoji: "🪔", image: "/images/toys/ludo.jpg", suggestedQty: 50 },
  { id: "corporate", title: "Corporate family days", caption: "Gifts for employees' kids", emoji: "💼", image: "/images/toys/robot.jpg", suggestedQty: 100 },
];
