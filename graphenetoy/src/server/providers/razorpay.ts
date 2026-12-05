import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";
import { getEnv, requireEnv } from "@/lib/env";

/**
 * Razorpay adapter (RFC §6.6, §8, §12).
 *
 * - Amounts are integer paise computed on the server from the database (never from the client).
 * - Checkout success is confirmed by verifying the signature against the server-stored
 *   order id, not by trusting the browser redirect.
 * - Webhooks are verified against the exact raw request body before parsing.
 * - Never call this while a database transaction is open (RFC §11.3).
 */

let client: Razorpay | undefined;

export function isRazorpayConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

/** The publishable key id that Razorpay Checkout needs in the browser (not a secret). */
export function razorpayKeyId(): string {
  return requireEnv("RAZORPAY_KEY_ID").RAZORPAY_KEY_ID;
}

function getClient(): Razorpay {
  if (!client) {
    const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = requireEnv(
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
    );
    client = new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET });
  }
  return client;
}

export type CreateRazorpayOrderInput = {
  /** Integer paise, e.g. 129900 for ₹1,299.00. */
  amountPaise: number;
  /** Internal order number (max 40 chars per Razorpay). */
  receipt: string;
  notes?: Record<string, string>;
};

export type RazorpayOrderRef = {
  providerOrderId: string;
  amountPaise: number;
  currency: "INR";
  status: string;
};

export async function createRazorpayOrder(
  input: CreateRazorpayOrderInput,
): Promise<RazorpayOrderRef> {
  if (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw new Error("amountPaise must be a positive integer number of paise");
  }

  const order = await getClient().orders.create({
    amount: input.amountPaise,
    currency: "INR",
    receipt: input.receipt,
    notes: input.notes,
  });

  return {
    providerOrderId: order.id,
    amountPaise: Number(order.amount),
    currency: "INR",
    status: order.status,
  };
}

export type RazorpayPaymentState = {
  id: string;
  orderId: string | null;
  /** created | authorized | captured | refunded | failed */
  status: string;
  method: string | null;
  amountPaise: number;
  errorDescription: string | null;
};

/** Authoritative payment state for reconciliation (RFC §10). */
export async function fetchRazorpayPayment(providerPaymentId: string): Promise<RazorpayPaymentState> {
  const payment = await getClient().payments.fetch(providerPaymentId);
  return {
    id: payment.id,
    orderId: payment.order_id ?? null,
    status: payment.status,
    method: payment.method ?? null,
    amountPaise: Number(payment.amount),
    errorDescription: payment.error_description ?? null,
  };
}

function safeEqualHex(expectedHex: string, actual: string): boolean {
  const expected = Buffer.from(expectedHex, "utf8");
  const received = Buffer.from(actual, "utf8");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/**
 * Verifies the Standard Checkout handler response.
 * `providerOrderId` must come from our database, not from the client payload.
 */
export function verifyCheckoutSignature(params: {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}): boolean {
  const { RAZORPAY_KEY_SECRET } = requireEnv("RAZORPAY_KEY_SECRET");
  const expected = createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(`${params.providerOrderId}|${params.providerPaymentId}`)
    .digest("hex");
  return safeEqualHex(expected, params.signature);
}

/**
 * Verifies the X-Razorpay-Signature header. Pass the raw body string exactly as
 * received (`await request.text()`), before any JSON parsing.
 */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const { RAZORPAY_WEBHOOK_SECRET } = requireEnv("RAZORPAY_WEBHOOK_SECRET");
  const expected = createHmac("sha256", RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature);
}
