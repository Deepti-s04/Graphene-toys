import { z } from "zod";

import { MAX_LINE_QTY } from "@/modules/catalog/constants";

import { couponCodeSchema } from "@/modules/coupons/schemas";

import { giftPackSchema } from "./gift-pack";

import { PAYMENT_CHOICES } from "./constants";

const id = z.string().min(1).max(64);

/**
 * What the browser sends to place an order: item ids and quantities, an address id and a
 * payment choice. Never prices or totals (RFC §8.1, rule 5).
 */
export const placeOrderSchema = z.object({
  items: z
    .array(z.object({ variantId: id, quantity: z.number().int().min(1).max(MAX_LINE_QTY) }))
    .min(1, "Your bag is empty.")
    .max(50),
  addressId: id,
  payment: z.enum(PAYMENT_CHOICES),
  /** Optional coupon code. The server re-checks it and works out the discount itself. */
  couponCode: couponCodeSchema.optional(),
  /** Optional gift packing: option ids, quantities and text. The server prices it from the database. */
  giftPack: giftPackSchema.optional(),
  /** Random per checkout attempt, so a double click or retry returns the same order. */
  attemptKey: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
});
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

/** Razorpay Checkout's success handler payload. */
export const verifyPaymentSchema = z.object({
  orderNumber: z.string().regex(/^GT\d{6}-[A-Z0-9]{6}$/),
  razorpayOrderId: z.string().min(1).max(64),
  razorpayPaymentId: z.string().min(1).max(64),
  razorpaySignature: z.string().regex(/^[a-f0-9]{64}$/),
});
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
