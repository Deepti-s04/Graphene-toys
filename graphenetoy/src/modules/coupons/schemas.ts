import { z } from "zod";

import { MAX_LINE_QTY } from "@/modules/catalog/constants";

const id = z.string().min(1).max(64);

/** A coupon code as typed. Normalized and checked on the server. */
export const couponCodeSchema = z.string().trim().min(3, "Enter a coupon code.").max(24, "That code is too long.");

/** Items and quantities only: the server prices them (never trust a client subtotal). */
export const couponBagSchema = z.object({
  items: z
    .array(z.object({ variantId: id, quantity: z.number().int().min(1).max(MAX_LINE_QTY) }))
    .max(50),
});

export const applyCouponSchema = couponBagSchema.extend({ code: couponCodeSchema });
