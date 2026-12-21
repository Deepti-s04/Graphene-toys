"use server";

import { runAction, type ActionResult } from "@/server/api/action";
import { requireApiUser } from "@/server/api/session";
import { parseOrThrow } from "@/server/api/validate";
import { enforceRateLimit } from "@/server/rate-limit";
import { placeOrderSchema, verifyPaymentSchema } from "@/modules/checkout/schemas";
import { placeOrder, verifyPayment } from "@/modules/checkout/service";
import type { PlaceOrderResult, VerifyPaymentResult } from "@/modules/checkout/types";

// Checkout mutations (RFC §8: POST /api/checkout and /api/payments/razorpay/verify, as
// Server Actions). Sign-in required (owner decision, ADR-016). Totals are computed on
// the server from the database; the browser sends only ids, quantities and choices.

export async function placeOrderAction(input: unknown): Promise<ActionResult<PlaceOrderResult>> {
  return runAction("placeOrder", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("checkout.place", session.user.id, "Too many attempts. Wait a few minutes and try again.", { failClosed: true });
    const data = parseOrThrow(placeOrderSchema, input);
    return placeOrder({ id: session.user.id, email: session.user.email }, data);
  });
}

export async function verifyPaymentAction(input: unknown): Promise<ActionResult<VerifyPaymentResult>> {
  return runAction("verifyPayment", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("checkout.verify", session.user.id, undefined, { failClosed: true });
    return verifyPayment(session.user.id, parseOrThrow(verifyPaymentSchema, input));
  });
}
