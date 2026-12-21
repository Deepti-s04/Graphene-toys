"use server";

import { runAction, type ActionResult } from "@/server/api/action";
import { requireApiUser } from "@/server/api/session";
import { parseOrThrow } from "@/server/api/validate";
import { enforceRateLimit } from "@/server/rate-limit";
import { applyCouponSchema, couponBagSchema } from "@/modules/coupons/schemas";
import { bagSubtotalPaise, listOffers, previewCoupon } from "@/modules/coupons/service";
import type { AppliedCoupon, Offer } from "@/modules/coupons/types";

// Coupon checks for the checkout page (ADR-040). Advisory only: placing the order checks
// the code again and works out the discount itself, so nothing here can be trusted by it.

export async function applyCouponAction(input: unknown): Promise<ActionResult<AppliedCoupon>> {
  return runAction("applyCoupon", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("coupons.check", session.user.id, "Too many code attempts. Wait a few minutes and try again.", { failClosed: true });
    const data = parseOrThrow(applyCouponSchema, input);
    return previewCoupon(session.user.id, data.code, await bagSubtotalPaise(data.items));
  });
}

export async function listOffersAction(input: unknown): Promise<ActionResult<Offer[]>> {
  return runAction("listOffers", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("coupons.offers", session.user.id);
    const data = parseOrThrow(couponBagSchema, input);
    return listOffers(session.user.id, await bagSubtotalPaise(data.items));
  });
}
