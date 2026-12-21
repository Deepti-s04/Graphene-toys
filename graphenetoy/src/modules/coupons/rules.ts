import { formatInr } from "@/lib/money";

// Pure coupon rules (RFC §6.5 "coupon eligibility"). No database here, so the server's
// checkout and the unit tests share one definition. Integer paise throughout.

export type CouponRule = {
  code: string;
  title: string;
  description: string | null;
  type: "PERCENT" | "FLAT";
  value: number;
  maxDiscountPaise: number | null;
  minSubtotalPaise: number;
  startsAt: Date;
  expiresAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number;
  firstOrderOnly: boolean;
  isActive: boolean;
};

/** What we know about this shopper and this coupon. */
export type CouponShopper = {
  /** Their uses of this coupon that still count (APPLIED). */
  uses: number;
  /** They have a placed (not cancelled, not unpaid) order already. */
  hasPlacedOrder: boolean;
};

export type CouponCheck = { ok: true; discountPaise: number } | { ok: false; reason: string };

export const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,24}$/;

/** "  first5 " → "FIRST5". */
export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase();
}

/** The rupee amount a coupon takes off a subtotal (never more than the subtotal). */
export function discountFor(rule: Pick<CouponRule, "type" | "value" | "maxDiscountPaise">, subtotalPaise: number): number {
  const raw = rule.type === "PERCENT" ? Math.floor((subtotalPaise * rule.value) / 100) : rule.value;
  const capped = rule.maxDiscountPaise == null ? raw : Math.min(raw, rule.maxDiscountPaise);
  return Math.max(0, Math.min(capped, subtotalPaise));
}

export function checkCoupon(rule: CouponRule, subtotalPaise: number, shopper: CouponShopper, now = new Date()): CouponCheck {
  if (!rule.isActive) return { ok: false, reason: "This code isn't active." };
  if (rule.startsAt > now) return { ok: false, reason: "This offer hasn't started yet." };
  if (rule.expiresAt && rule.expiresAt <= now) return { ok: false, reason: "This offer has expired." };
  if (rule.usageLimit != null && rule.usedCount >= rule.usageLimit) {
    return { ok: false, reason: "This offer has been fully claimed." };
  }
  if (shopper.uses >= rule.perUserLimit) {
    return { ok: false, reason: rule.perUserLimit === 1 ? "You've already used this code." : "You've used this code the maximum number of times." };
  }
  if (rule.firstOrderOnly && shopper.hasPlacedOrder) return { ok: false, reason: "This code is only for a first order." };
  if (subtotalPaise < rule.minSubtotalPaise) {
    return { ok: false, reason: `Add ${formatInr(rule.minSubtotalPaise - subtotalPaise)} more to use this code.` };
  }
  const discountPaise = discountFor(rule, subtotalPaise);
  if (discountPaise <= 0) return { ok: false, reason: "This code doesn't apply to your bag." };
  return { ok: true, discountPaise };
}

/**
 * Errors from re-checking an applied coupon that say nothing about the coupon itself (too many
 * requests, a temporary problem). The checkout keeps the coupon applied on these instead of dropping it:
 * placing the order checks the code again on the server, so keeping it can't cost anyone money.
 */
export function couponStaysOnError(code: string): boolean {
  return code === "RATE_LIMITED" || code === "SERVICE_UNAVAILABLE" || code === "INTERNAL_ERROR";
}
