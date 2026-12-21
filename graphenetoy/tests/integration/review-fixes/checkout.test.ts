import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { prisma } from "@/lib/prisma";
import { applyPaymentState, placeOrder } from "@/modules/checkout/service";
import { reconcileWebhookEvents } from "@/modules/checkout/webhooks";
import { assertLocalDatabase, cleanup, makeFixture, stockOf, type Fixture } from "../../helpers/fixtures";

// These tests place real orders in a local database. Online orders create a Razorpay *test-mode* order
// (the keys in .env.local are rzp_test_...; no money moves).

let fx: Fixture;
const customer = () => ({ id: fx.user.id, email: fx.user.email });
const input = (extra: Record<string, unknown> = {}) => ({
  items: [{ variantId: fx.variant.id, quantity: 1 }],
  addressId: fx.address.id,
  payment: "UPI" as const,
  attemptKey: crypto.randomUUID(),
  ...extra,
});
const captured = (providerOrderId: string, amountPaise: number, id = `pay_test_${Math.random().toString(36).slice(2, 10)}`) => ({
  id, orderId: providerOrderId, status: "captured", method: "upi", amountPaise, errorDescription: null,
});
async function pendingInfo(orderNumber: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { orderNumber }, include: { paymentAttempts: true, couponRedemption: true } });
  const attempt = order.paymentAttempts[0];
  return { order, attempt, providerOrderId: attempt?.providerOrderId as string, amount: attempt?.amountPaise as number };
}

before(async () => {
  assertLocalDatabase();
  assert.ok(process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_"), "These tests need Razorpay TEST keys");
  fx = await makeFixture({ stock: 3, coupon: true });
});
after(async () => {
  await cleanup(fx);
  await prisma.$disconnect();
});

describe("#1 a retry after a failed or abandoned payment is not blocked by the shopper's own old order", () => {
  it("switching payment method re-uses the coupon and the last unit of stock", async () => {
    await prisma.inventory.update({ where: { variantId: fx.variant.id }, data: { onHand: 1, reserved: 0 } });

    // 1. Pay with UPI: a pending order holds the coupon use and the only unit.
    const first = await placeOrder(customer(), input({ couponCode: fx.coupon!.code }));
    assert.equal(first.kind, "pay");
    const a = await pendingInfo(first.orderNumber);
    assert.equal(a.order.status, "PENDING_PAYMENT");
    assert.equal(a.order.couponRedemption?.status, "APPLIED");
    assert.deepEqual(await stockOf(fx.variant.id), { onHand: 1, reserved: 1 });

    // 2. The payment fails. The shopper picks card and tries again: before the fix this said
    //    "You've already used this code", and their own hold blocked the last unit.
    const second = await placeOrder(customer(), input({ payment: "CARD", couponCode: fx.coupon!.code }));
    assert.equal(second.kind, "pay");
    const b = await pendingInfo(second.orderNumber);
    assert.equal(b.order.status, "PENDING_PAYMENT");
    assert.equal(b.order.discountPaise, 10_000, "the coupon applied to the new order");

    // 3. The old order was given up: cancelled, coupon released, and the stock is held once, by the new order.
    const aAfter = await pendingInfo(first.orderNumber);
    assert.equal(aAfter.order.status, "CANCELLED");
    assert.equal(aAfter.order.couponRedemption?.status, "RELEASED");
    assert.deepEqual(await stockOf(fx.variant.id), { onHand: 1, reserved: 1 });
    const coupon = await prisma.coupon.findUniqueOrThrow({ where: { id: fx.coupon!.id } });
    assert.equal(coupon.usedCount, 1, "exactly one coupon use is counted");
  });

  it("never cancels an order that already has a captured payment", async () => {
    const { order, attempt, providerOrderId, amount } = await pendingInfo(
      (await prisma.order.findFirstOrThrow({ where: { userId: fx.user.id, status: "PENDING_PAYMENT" } })).orderNumber,
    );
    assert.ok(attempt);
    await applyPaymentState(providerOrderId, captured(providerOrderId, amount));
    assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status, "CONFIRMED");

    // A later checkout (another bag) must leave the confirmed order alone.
    await prisma.inventory.update({ where: { variantId: fx.variant.id }, data: { onHand: 5, reserved: 0 } });
    const next = await placeOrder(customer(), input({ payment: "COD" }));
    assert.ok(next.kind === "pay" || next.kind === "confirmed");
    assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status, "CONFIRMED");
  });
});

describe("#3 a payment that arrives after the hold expired keeps its coupon use", () => {
  it("re-confirms the order and counts the coupon again", async () => {
    // A fresh coupon-bearing order, then its hold expires (the cron cancels it and gives the coupon back).
    const coupon2 = await prisma.coupon.create({
      data: { code: `ZZLATE${fx.tag.toUpperCase()}`, title: "Late", description: "Test", type: "FLAT", value: 5_000, perUserLimit: 1, minSubtotalPaise: 0, isListed: false },
    });
    try {
      await prisma.inventory.update({ where: { variantId: fx.variant.id }, data: { onHand: 5, reserved: 0 } });
      const placed = await placeOrder(customer(), input({ couponCode: coupon2.code }));
      assert.equal(placed.kind, "pay");
      const { order, providerOrderId, amount } = await pendingInfo(placed.orderNumber);
      await prisma.inventoryReservation.updateMany({ where: { orderId: order.id }, data: { expiresAt: new Date(Date.now() - 60_000) } });
      const { releaseExpiredReservations } = await import("@/modules/checkout/service");
      assert.ok((await releaseExpiredReservations({ orderIds: [order.id] })) >= 1);
      assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status, "CANCELLED");
      assert.equal((await prisma.coupon.findUniqueOrThrow({ where: { id: coupon2.id } })).usedCount, 0, "the use was given back");

      // The customer pays anyway, after the hold expired.
      assert.equal(await applyPaymentState(providerOrderId, captured(providerOrderId, amount)), "CONFIRMED");
      const redemption = await prisma.couponRedemption.findUniqueOrThrow({ where: { orderId: order.id } });
      assert.equal(redemption.status, "APPLIED", "the paid order's coupon use counts again");
      assert.equal(redemption.releasedAt, null);
      assert.equal((await prisma.coupon.findUniqueOrThrow({ where: { id: coupon2.id } })).usedCount, 1);

      // A repeat of the same payment event changes nothing.
      await applyPaymentState(providerOrderId, captured(providerOrderId, amount));
      assert.equal((await prisma.coupon.findUniqueOrThrow({ where: { id: coupon2.id } })).usedCount, 1);
    } finally {
      await prisma.couponRedemption.deleteMany({ where: { couponId: coupon2.id } });
      await prisma.coupon.delete({ where: { id: coupon2.id } });
    }
  });
});

describe("#2 a failed Razorpay webhook event is retried", () => {
  it("processes FAILED and stuck events, leaves fresh and old ones, and records a failure again", async () => {
    await prisma.inventory.update({ where: { variantId: fx.variant.id }, data: { onHand: 9, reserved: 0 } });
    const placed = await placeOrder(customer(), input());
    assert.equal(placed.kind, "pay");
    const { order, providerOrderId, amount } = await pendingInfo(placed.orderNumber);
    const paymentId = `pay_test_${fx.tag}`;
    const make = (suffix: string, data: Record<string, unknown>) =>
      prisma.webhookEvent.create({
        data: { provider: "RAZORPAY", providerEventId: `evt_${fx.tag}_${suffix}`, eventType: "payment.captured", signatureValid: true, payloadReference: paymentId, ...data } as never,
      });
    const failed = await make("failed", { processingStatus: "FAILED", receivedAt: new Date(Date.now() - 60_000) });
    const stuck = await make("stuck", { processingStatus: "ACCEPTED", receivedAt: new Date(Date.now() - 10 * 60_000) });
    const fresh = await make("fresh", { processingStatus: "ACCEPTED", receivedAt: new Date() });
    const old = await make("old", { processingStatus: "FAILED", receivedAt: new Date(Date.now() - 30 * 3_600_000) });
    const mine = new Set([failed.id, stuck.id, fresh.id, old.id]);

    // First attempt: Razorpay can't be reached. The events stay FAILED (and are not lost).
    let calls = 0;
    const down = async () => { calls++; throw new Error("Razorpay is unreachable"); };
    const r1 = await reconcileWebhookEvents({ fetchPayment: down });
    assert.ok(calls >= 2 && r1.failed >= 2);
    assert.equal((await prisma.webhookEvent.findUniqueOrThrow({ where: { id: failed.id } })).processingStatus, "FAILED");
    assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status, "PENDING_PAYMENT");

    // Second attempt: Razorpay answers. The payment is applied once and the order is confirmed.
    const up = async () => captured(providerOrderId, amount, paymentId);
    const r2 = await reconcileWebhookEvents({ fetchPayment: up });
    assert.ok(r2.processed >= 2);
    assert.equal((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status, "CONFIRMED");
    const statuses = Object.fromEntries((await prisma.webhookEvent.findMany({ where: { id: { in: [...mine] } } })).map((e) => [e.id, e.processingStatus]));
    assert.equal(statuses[failed.id], "PROCESSED");
    assert.equal(statuses[stuck.id], "PROCESSED");
    assert.equal(statuses[fresh.id], "ACCEPTED", "an event the route is still processing is left alone");
    assert.equal(statuses[old.id], "FAILED", "events older than a day are not retried");
    // The same payment applied twice did not confirm or notify twice.
    const outbox = await prisma.outboxEvent.count({ where: { aggregateId: order.id, eventType: "order.confirmed" } });
    assert.equal(outbox, 1);
    await prisma.webhookEvent.deleteMany({ where: { id: { in: [...mine] } } });
  });
});
