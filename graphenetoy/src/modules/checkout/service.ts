import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { Prisma, type PaymentMethod } from "@/generated/prisma/client";
import { formatInr } from "@/lib/money";
import { sortedBy, compareIds } from "@/lib/lock-order";
import { prisma } from "@/lib/prisma";
import { getOwnedAddress } from "@/modules/addresses/service";
import { LISTABLE_PRODUCT } from "@/modules/catalog/service";
import { normalizeCouponCode } from "@/modules/coupons/rules";
import { previewCoupon, redeemCoupon, reinstateCoupon, releaseCoupon } from "@/modules/coupons/service";
import {
  commitGiftStock,
  releaseGiftStock,
  reserveGiftStock,
  resolveGiftPack,
  retakeGiftStock,
} from "@/modules/gift-pack/service";
import { AppError, notFound } from "@/server/api/errors";
import { inngest } from "@/server/inngest/client";
import { ORDER_CONFIRMED } from "@/server/inngest/events";
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  isRazorpayConfigured,
  razorpayKeyId,
  verifyCheckoutSignature,
  type RazorpayPaymentState,
} from "@/server/providers/razorpay";

import { COD_MAX_ORDER_PAISE, RAZORPAY_METHOD, RESERVATION_MINUTES, type PaymentChoice } from "./constants";
import { priceOrder } from "./pricing";
import type { PlaceOrderInput, VerifyPaymentInput } from "./schemas";
import type { PlaceOrderResult, VerifyPaymentResult } from "./types";

/**
 * Checkout (RFC §6.5, §6.6, §9.2, §9.3, §10). Flow for one order:
 *
 *  1. Re-read variants, prices and the address on the server; price with `priceOrder`.
 *  2. One short transaction: pending order + item snapshots + conditional stock
 *     reservations (`onHand - reserved >= qty`, so two shoppers can't both get the last
 *     unit). COD orders commit their stock and are confirmed in the same transaction.
 *  3. Online: after commit, create the Razorpay order and a PaymentAttempt (never inside
 *     the transaction, rule 6). If Razorpay fails, cancel and release the stock.
 *  4. Payment is confirmed by signature + a provider fetch (`verifyPayment`) or by the
 *     webhook; whichever comes first commits stock and confirms the order. Both are
 *     idempotent and lock the order row, so running twice changes nothing.
 *  5. Unpaid orders give their stock back after RESERVATION_MINUTES
 *     (`releaseExpiredReservations`, Inngest cron + opportunistically at checkout).
 */

type Tx = Prisma.TransactionClient;
type Customer = { id: string; email: string };

const ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** Phone-only accounts get a placeholder email that must never reach Razorpay (ADR-009). */
const PLACEHOLDER_EMAIL_DOMAIN = "@phone.graphenetoy.invalid";

/** e.g. GT261205-K7Q2MX: date for support conversations, random part so numbers aren't guessable. */
function newOrderNumber(): string {
  const now = new Date();
  const date = [now.getUTCFullYear() % 100, now.getUTCMonth() + 1, now.getUTCDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("");
  const bytes = randomBytes(6);
  const suffix = Array.from(bytes, (b) => ORDER_ALPHABET[b % ORDER_ALPHABET.length]).join("");
  return `GT${date}-${suffix}`;
}

/** Same attempt key + same request → same order. A changed bag, address or method → a new one. */
function idempotencyKeyFor(input: PlaceOrderInput, items: Map<string, number>): string {
  const fingerprint = createHash("sha256")
    .update(JSON.stringify([[...items].sort(), input.addressId, input.payment, input.couponCode ? normalizeCouponCode(input.couponCode) : null, input.giftPack ?? null]))
    .digest("hex")
    .slice(0, 24);
  return `${input.attemptKey}:${fingerprint}`;
}

/** Locks the order row for the rest of the transaction (webhook vs verify vs expiry). */
async function lockOrder(tx: Tx, orderId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE`;
  return tx.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { items: true, inventoryReservations: true, paymentAttempts: true },
  });
}

/** Holds `quantity` units; false if fewer are sellable. The WHERE keeps 0 <= reserved <= onHand. */
async function reserveStock(tx: Tx, variantId: string, quantity: number): Promise<boolean> {
  const updated = await tx.$executeRaw`
    UPDATE "Inventory"
    SET "reserved" = "reserved" + ${quantity}, "version" = "version" + 1, "updatedAt" = now()
    WHERE "variantId" = ${variantId} AND "onHand" - "reserved" >= ${quantity}`;
  return updated === 1;
}

/** Turns every ACTIVE reservation of the order into a sale: onHand and reserved both drop. */
async function commitReservations(tx: Tx, orderId: string, reason: string) {
  // Lock order everywhere: toys by id, then gift items by id (same as when the order is placed).
  const reservations = await tx.inventoryReservation.findMany({ where: { orderId, status: "ACTIVE" } }).then(sortedBy("variantId"));
  for (const reservation of reservations) {
    const updated = await tx.$executeRaw`
      UPDATE "Inventory"
      SET "onHand" = "onHand" - ${reservation.quantity}, "reserved" = "reserved" - ${reservation.quantity},
          "version" = "version" + 1, "updatedAt" = now()
      WHERE "variantId" = ${reservation.variantId}
        AND "reserved" >= ${reservation.quantity} AND "onHand" >= ${reservation.quantity}`;
    if (updated !== 1) throw new Error(`Inventory invariant broken committing reservation ${reservation.id}`);
    await tx.inventoryReservation.update({
      where: { id: reservation.id },
      data: { status: "COMMITTED", committedAt: new Date() },
    });
    await tx.inventoryMovement.create({
      data: {
        variantId: reservation.variantId,
        delta: -reservation.quantity,
        reason,
        referenceType: "Order",
        referenceId: orderId,
      },
    });
  }
  await commitGiftStock(tx, orderId);
}

/** Gives back every ACTIVE reservation of the order. */
async function releaseReservations(tx: Tx, orderId: string) {
  const reservations = await tx.inventoryReservation.findMany({ where: { orderId, status: "ACTIVE" } }).then(sortedBy("variantId"));
  for (const reservation of reservations) {
    await tx.$executeRaw`
      UPDATE "Inventory"
      SET "reserved" = "reserved" - ${reservation.quantity}, "version" = "version" + 1, "updatedAt" = now()
      WHERE "variantId" = ${reservation.variantId} AND "reserved" >= ${reservation.quantity}`;
    await tx.inventoryReservation.update({
      where: { id: reservation.id },
      data: { status: "RELEASED", releasedAt: new Date() },
    });
  }
  await releaseGiftStock(tx, orderId);
}

async function confirmOrder(tx: Tx, orderId: string, orderNumber: string) {
  await tx.order.update({ where: { id: orderId }, data: { status: "CONFIRMED" } });
  // Picked up by the outbox dispatcher for the confirmation email and shipment (rule 10).
  await tx.outboxEvent.create({
    data: {
      aggregateType: "Order",
      aggregateId: orderId,
      eventType: "order.confirmed",
      payload: { orderId, orderNumber },
      idempotencyKey: `order.confirmed:${orderId}`,
    },
  });
}

/**
 * Tells Inngest an order was confirmed so its emails go out right away. Best effort and
 * time-boxed: the order is already saved with an outbox row, and the dispatcher sweeps
 * anything this misses, so a failure here only means a delay of up to a minute.
 */
async function announceOrderConfirmed(orderId: string): Promise<void> {
  try {
    await Promise.race([
      inngest.send({ id: `order.confirmed:${orderId}`, name: ORDER_CONFIRMED, data: { orderId } }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), 2000)),
    ]);
  } catch (error) {
    console.warn(`[checkout] Couldn't reach Inngest for order ${orderId}; the outbox dispatcher will send it.`, error);
  }
}

// ---------------------------------------------------------------------------
// Place order
// ---------------------------------------------------------------------------

export async function placeOrder(customer: Customer, input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const method: PaymentMethod = input.payment === "COD" ? "COD" : "ONLINE";
  if (method === "ONLINE" && !isRazorpayConfigured()) {
    throw new AppError("SERVICE_UNAVAILABLE", "Online payment isn't available right now. Choose Cash on Delivery or try again later.");
  }

  const items = new Map<string, number>();
  for (const item of input.items) items.set(item.variantId, (items.get(item.variantId) ?? 0) + item.quantity);
  const idempotencyKey = idempotencyKeyFor(input, items);

  const existing = await prisma.order.findUnique({
    where: { userId_idempotencyKey: { userId: customer.id, idempotencyKey } },
    select: { id: true },
  });
  if (existing) return resumeOrder(customer, existing.id, input.payment);

  // A new checkout replaces this shopper's older unpaid ones, so they can't block it.
  await cancelOwnPendingOrders(customer.id);

  const address = await getOwnedAddress(customer.id, input.addressId);
  const variantIds = [...items.keys()];
  await releaseExpiredReservations({ variantIds });

  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds }, isActive: true, product: LISTABLE_PRODUCT },
    include: { product: { select: { name: true, _count: { select: { variants: { where: { isActive: true } } } } } } },
  });
  if (variants.length !== variantIds.length) {
    throw new AppError("CONFLICT", "Some toys in your bag are no longer available. Remove them and try again.");
  }

  // Always claim stock in the same order (by id). Two orders sharing toys then can't each wait on the
  // other's row lock and deadlock.
  const lines = [...variants].sort((a, b) => compareIds(a.id, b.id)).map((variant) => ({
    variant,
    quantity: items.get(variant.id)!,
    unitPricePaise: variant.sellingPricePaise,
  }));
  const subtotalPaise = lines.reduce((sum, line) => sum + line.unitPricePaise * line.quantity, 0);
  const coupon = input.couponCode ? await previewCoupon(customer.id, input.couponCode, subtotalPaise) : null;
  // COD takes a 10% online advance (ADR-042). Without Razorpay that's impossible: only local
  // development may then place a plain COD order, so the flow can be tried without keys.
  const codAdvance = isRazorpayConfigured();
  if (method === "COD" && !codAdvance && process.env.NODE_ENV === "production") {
    throw new AppError("SERVICE_UNAVAILABLE", "Cash on Delivery needs an online advance, which isn't available right now. Please try again later.");
  }
  // Gift packing: priced from the database, never from the browser (rule 5).
  const gift = input.giftPack ? await resolveGiftPack(input.giftPack) : null;
  const totals = priceOrder(lines, input.payment, coupon?.discountPaise ?? 0, codAdvance, gift?.totalPaise ?? 0);
  const codNeedsAdvance = method === "COD" && totals.advancePaise > 0;
  if (method === "COD" && !totals.codAllowed) {
    throw new AppError("VALIDATION_ERROR", `Cash on Delivery is available on orders up to ${formatInr(COD_MAX_ORDER_PAISE)}.`);
  }

  const deliveryAddressSnapshot = {
    fullName: address.recipientName,
    phone: address.phone,
    line1: address.addressLine1,
    line2: address.addressLine2,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    countryCode: address.countryCode,
    label: address.label,
    deliveryInstructions: address.deliveryInstructions,
    latitude: address.latitude,
    longitude: address.longitude,
  };
  const orderNumber = newOrderNumber();
  const expiresAt = new Date(Date.now() + RESERVATION_MINUTES * 60_000);

  let orderId: string;
  try {
    orderId = await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          orderNumber,
          userId: customer.id,
          paymentMethod: method,
          subtotalPaise: totals.subtotalPaise,
          discountPaise: totals.discountPaise,
          couponCodeSnapshot: coupon?.code ?? null,
          shippingPaise: totals.shippingPaise,
          codFeePaise: totals.codFeePaise,
          advancePaise: totals.advancePaise,
          giftPackPaise: totals.giftPackPaise,
          giftPackSnapshot: gift?.snapshot ?? Prisma.DbNull,
          taxPaise: totals.taxPaise,
          totalPaise: totals.totalPaise,
          deliveryAddressSnapshot,
          shippingQuoteSnapshot: { policy: "flat-v1", shippingPaise: totals.shippingPaise },
          idempotencyKey,
          items: {
            create: lines.map(({ variant, quantity, unitPricePaise }) => ({
              variantId: variant.id,
              productNameSnapshot: variant.product.name,
              variantNameSnapshot: variant.product._count.variants > 1 ? variant.name : null,
              skuSnapshot: variant.sku,
              unitPricePaise,
              quantity,
              taxClassSnapshot: variant.taxClass,
              taxPaise: 0,
              lineTotalPaise: unitPricePaise * quantity,
            })),
          },
        },
      });

      if (coupon) {
        await redeemCoupon(tx, {
          userId: customer.id,
          orderId: order.id,
          code: coupon.code,
          subtotalPaise: totals.subtotalPaise,
          expectedDiscountPaise: coupon.discountPaise,
        });
      }

      for (const { variant, quantity } of lines) {
        if (!(await reserveStock(tx, variant.id, quantity))) {
          throw new AppError(
            "CONFLICT",
            `Sorry, “${variant.product.name}” doesn't have ${quantity} left. Lower the quantity or remove it.`,
          );
        }
      }
      await tx.inventoryReservation.createMany({
        data: lines.map(({ variant, quantity }) => ({ orderId: order.id, variantId: variant.id, quantity, expiresAt })),
      });
      if (gift) await reserveGiftStock(tx, order.id, gift.lines, expiresAt);

      if (method === "COD" && !codNeedsAdvance) {
        await commitReservations(tx, order.id, "order.cod");
        await confirmOrder(tx, order.id, orderNumber);
      }
      return order.id;
    });
  } catch (error) {
    // A double click raced us to the same idempotency key: return that order instead.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await prisma.order.findUnique({
        where: { userId_idempotencyKey: { userId: customer.id, idempotencyKey } },
        select: { id: true },
      });
      if (raced) return resumeOrder(customer, raced.id, input.payment);
    }
    throw error;
  }

  if (method === "COD" && !codNeedsAdvance) {
    await announceOrderConfirmed(orderId);
    return { kind: "confirmed", orderNumber };
  }
  return startOnlinePayment(customer, orderId, input.payment);
}

/**
 * Starting a new checkout gives up the shopper's own unpaid ones (a payment that failed or was
 * abandoned, or the same bag with another payment method). Without this, the old order keeps its
 * coupon use and stock hold for the full hold time and blocks the shopper's own retry. Orders with
 * an authorized or captured payment are never touched. If the old order's payment window is still
 * open and pays late, `captureStock` re-takes the stock and the coupon use.
 */
export async function cancelOwnPendingOrders(userId: string): Promise<number> {
  const pending = await prisma.order.findMany({
    where: { userId, status: "PENDING_PAYMENT", paymentAttempts: { none: { status: { in: ["AUTHORIZED", "CAPTURED"] } } } },
    select: { id: true },
    take: 10,
  });
  let cancelled = 0;
  for (const { id } of pending) {
    const done = await prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, id);
      if (order.status !== "PENDING_PAYMENT") return false;
      if (order.paymentAttempts.some((a) => a.status === "AUTHORIZED" || a.status === "CAPTURED")) return false;
      await releaseReservations(tx, id);
      await releaseCoupon(tx, id);
      await tx.order.update({ where: { id }, data: { status: "CANCELLED" } });
      return true;
    });
    if (done) cancelled++;
  }
  return cancelled;
}

/** A repeated request for an order that already exists. */
async function resumeOrder(customer: Customer, orderId: string, payment: PaymentChoice): Promise<PlaceOrderResult> {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { inventoryReservations: { where: { status: "ACTIVE" } } },
  });
  if (order.status === "CANCELLED") {
    throw new AppError("CONFLICT", "This checkout timed out and the toys were released. Please place the order again.");
  }
  if (order.status !== "PENDING_PAYMENT") return { kind: "confirmed", orderNumber: order.orderNumber };
  if (order.inventoryReservations.some((reservation) => reservation.expiresAt < new Date())) {
    await releaseExpiredReservations({ orderIds: [order.id] });
    throw new AppError("CONFLICT", "This checkout timed out and the toys were released. Please place the order again.");
  }
  return startOnlinePayment(customer, order.id, payment);
}

/** Creates (or reuses) the Razorpay order for a pending order. Outside any transaction. */
async function startOnlinePayment(customer: Customer, orderId: string, payment: PaymentChoice): Promise<PlaceOrderResult> {
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { paymentAttempts: { orderBy: { createdAt: "desc" } } },
  });
  const address = order.deliveryAddressSnapshot as { fullName: string; phone: string };
  // A COD order only pays its advance online; everything else pays the full total.
  const chargePaise = order.advancePaise > 0 ? order.advancePaise : order.totalPaise;
  const reusable = order.paymentAttempts.find(
    (attempt) => attempt.providerOrderId && attempt.amountPaise === chargePaise && attempt.status !== "CAPTURED",
  );

  let providerOrderId = reusable?.providerOrderId ?? null;
  if (!providerOrderId) {
    try {
      const created = await createRazorpayOrder({
        amountPaise: chargePaise,
        receipt: order.orderNumber,
        notes: { orderId: order.id, orderNumber: order.orderNumber },
      });
      providerOrderId = created.providerOrderId;
    } catch (error) {
      console.error("[checkout] Razorpay order creation failed", error);
      // Compensate (RFC §6.5): give the stock back now rather than waiting for expiry.
      await prisma.$transaction(async (tx) => {
        const locked = await lockOrder(tx, order.id);
        if (locked.status !== "PENDING_PAYMENT") return;
        await releaseReservations(tx, order.id);
        await releaseCoupon(tx, order.id);
        await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
      });
      throw new AppError("SERVICE_UNAVAILABLE", "We couldn't start the payment. Nothing was charged. Please try again.");
    }
    await prisma.paymentAttempt.create({
      data: { orderId: order.id, providerOrderId, amountPaise: chargePaise, currency: order.currency },
    });
  }

  const method = payment === "COD" ? "upi" : RAZORPAY_METHOD[payment];
  return {
    kind: "pay",
    orderNumber: order.orderNumber,
    razorpay: {
      keyId: razorpayKeyId(),
      orderId: providerOrderId,
      amountPaise: chargePaise,
      currency: "INR",
      method,
      prefill: {
        name: address.fullName,
        email: customer.email.endsWith(PLACEHOLDER_EMAIL_DOMAIN) ? undefined : customer.email,
        contact: `+91${address.phone}`,
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Payment confirmation (browser handler and webhook)
// ---------------------------------------------------------------------------

/** Razorpay Checkout's success callback. The browser's word is checked, never trusted (§10.1). */
export async function verifyPayment(userId: string, input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
  const order = await prisma.order.findFirst({
    where: { orderNumber: input.orderNumber, userId },
    include: { paymentAttempts: { where: { providerOrderId: input.razorpayOrderId } } },
  });
  const attempt = order?.paymentAttempts[0];
  if (!order || !attempt?.providerOrderId) throw notFound("Order");

  const signed = verifyCheckoutSignature({
    providerOrderId: attempt.providerOrderId, // from our database, not the browser
    providerPaymentId: input.razorpayPaymentId,
    signature: input.razorpaySignature,
  });
  if (!signed) throw new AppError("PAYMENT_NOT_VERIFIED", "We couldn't verify this payment. If money was taken, it will be refunded.");

  let payment: RazorpayPaymentState;
  try {
    payment = await fetchRazorpayPayment(input.razorpayPaymentId);
  } catch (error) {
    console.error("[checkout] fetching Razorpay payment failed", error);
    // Signed by Razorpay, so it happened; the webhook will finish the order.
    return { kind: "processing", orderNumber: order.orderNumber };
  }
  if (payment.orderId !== attempt.providerOrderId) {
    throw new AppError("PAYMENT_NOT_VERIFIED", "This payment doesn't belong to this order.");
  }

  const status = await applyPaymentState(attempt.providerOrderId, payment);
  if (status === "CONFIRMED") return { kind: "confirmed", orderNumber: order.orderNumber };
  if (payment.status === "failed") {
    throw new AppError("PAYMENT_NOT_VERIFIED", payment.errorDescription ?? "The payment failed. Nothing was charged.");
  }
  if (status === "CANCELLED") {
    throw new AppError(
      "CONFLICT",
      "Your payment went through, but the toys sold out while you paid. We'll refund you in full within 5–7 working days.",
    );
  }
  return { kind: "processing", orderNumber: order.orderNumber };
}

/**
 * Applies Razorpay's authoritative payment state to our attempt and order. Idempotent and
 * order-safe: a captured payment is never regressed by an older event (RFC §10).
 * Returns the order's status afterwards.
 */
export async function applyPaymentState(providerOrderId: string, payment: RazorpayPaymentState) {
  const attempt = await prisma.paymentAttempt.findUnique({
    where: { provider_providerOrderId: { provider: "RAZORPAY", providerOrderId } },
    select: { id: true, orderId: true },
  });
  if (!attempt) return null;

  const status = await prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, attempt.orderId);
    const current = order.paymentAttempts.find((a) => a.id === attempt.id)!;

    if (payment.status === "captured") {
      if (payment.amountPaise !== current.amountPaise) {
        await tx.auditLog.create({
          data: {
            action: "payment.amount_mismatch",
            targetType: "Order",
            targetId: order.id,
            metadata: { expected: current.amountPaise, received: payment.amountPaise, paymentId: payment.id },
          },
        });
        return order.status;
      }
      if (current.status !== "CAPTURED") {
        await tx.paymentAttempt.update({
          where: { id: current.id },
          data: { status: "CAPTURED", providerPaymentId: payment.id, method: payment.method, capturedAt: new Date() },
        });
      }
      if (order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") {
        return captureStock(tx, order);
      }
      return order.status;
    }

    if (current.status === "CAPTURED") return order.status; // never regress
    if (payment.status === "authorized") {
      await tx.paymentAttempt.update({
        where: { id: current.id },
        data: { status: "AUTHORIZED", providerPaymentId: payment.id, method: payment.method },
      });
    } else if (payment.status === "failed") {
      await tx.paymentAttempt.update({
        where: { id: current.id },
        data: {
          status: "FAILED",
          method: payment.method,
          failureMessage: payment.errorDescription?.slice(0, 500) ?? null,
        },
      });
    }
    return order.status;
  });

  // Confirmed (now or earlier): make sure the customer's emails are on their way. The
  // event id is the order, so repeats are dropped (and the handler checks too).
  if (status === "CONFIRMED") await announceOrderConfirmed(attempt.orderId);
  return status;
}

/** Payment is captured: commit the held stock, or re-take it if the hold had expired. */
async function captureStock(tx: Tx, order: Awaited<ReturnType<typeof lockOrder>>) {
  const active = order.inventoryReservations.filter((r) => r.status === "ACTIVE");
  if (order.status === "PENDING_PAYMENT" && active.length === order.items.length) {
    await commitReservations(tx, order.id, "order.paid");
    await confirmOrder(tx, order.id, order.orderNumber);
    return "CONFIRMED" as const;
  }

  // Paid after the hold expired (§9.3): take the stock again if it's still there.
  // Start clean so nothing is held twice.
  await releaseReservations(tx, order.id);
  const rows = await tx.$queryRaw<{ variantId: string; sellable: number }[]>`
    SELECT "variantId", ("onHand" - "reserved")::int AS "sellable" FROM "Inventory"
    WHERE "variantId" IN (${Prisma.join(order.items.map((item) => item.variantId))})
    ORDER BY "variantId" COLLATE "C"
    FOR UPDATE`;
  const sellable = new Map(rows.map((row) => [row.variantId, row.sellable]));
  const enough =
    order.items.every((item) => (sellable.get(item.variantId) ?? 0) >= item.quantity) && (await retakeGiftStock(tx, order.id));
  if (!enough) {
    await releaseCoupon(tx, order.id);
    await tx.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } });
    await tx.auditLog.create({
      data: {
        action: "payment.captured_without_stock",
        targetType: "Order",
        targetId: order.id,
        reason: "Paid after the stock hold expired and the toys sold out. Refund needed.",
      },
    });
    return "CANCELLED" as const;
  }
  // The coupon use was given back when the hold expired: take it again for this paid order.
  await reinstateCoupon(tx, order.id);
  for (const item of [...order.items].sort((x, y) => compareIds(x.variantId, y.variantId))) {
    await reserveStock(tx, item.variantId, item.quantity);
    await tx.inventoryReservation.upsert({
      where: { orderId_variantId: { orderId: order.id, variantId: item.variantId } },
      update: { status: "ACTIVE", releasedAt: null, expiresAt: new Date() },
      create: { orderId: order.id, variantId: item.variantId, quantity: item.quantity, expiresAt: new Date() },
    });
  }
  await commitReservations(tx, order.id, "order.paid");
  await confirmOrder(tx, order.id, order.orderNumber);
  return "CONFIRMED" as const;
}

// ---------------------------------------------------------------------------
// Expiry
// ---------------------------------------------------------------------------

/**
 * Releases stock held by unpaid orders past their expiry and cancels those orders.
 * Skips any order with an authorized or captured payment (that one will be confirmed).
 * Safe to run concurrently: each order is locked and re-checked. Returns orders released.
 */
export async function releaseExpiredReservations(
  scope: { variantIds?: string[]; orderIds?: string[]; limit?: number } = {},
): Promise<number> {
  const expired = await prisma.inventoryReservation.findMany({
    where: {
      status: "ACTIVE",
      expiresAt: { lt: new Date() },
      ...(scope.variantIds ? { variantId: { in: scope.variantIds } } : {}),
      ...(scope.orderIds ? { orderId: { in: scope.orderIds } } : {}),
    },
    select: { orderId: true },
    distinct: ["orderId"],
    take: scope.limit ?? 50,
  });

  let released = 0;
  for (const { orderId } of expired) {
    const done = await prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (order.status !== "PENDING_PAYMENT") return false;
      if (order.paymentAttempts.some((a) => a.status === "AUTHORIZED" || a.status === "CAPTURED")) return false;
      await releaseReservations(tx, orderId);
      await releaseCoupon(tx, orderId);
      await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED" } });
      return true;
    });
    if (done) released++;
  }
  return released;
}
