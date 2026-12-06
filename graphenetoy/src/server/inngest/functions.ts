import type { InngestFunction } from "inngest";

import { releaseExpiredReservations } from "@/modules/checkout/service";
import { sendOrderConfirmedEmail, sendOrderConfirmedSms } from "@/server/services/order-notifications";
import { dispatchOutbox, markOutboxProcessed } from "@/server/services/outbox";

import { inngest } from "./client";
import { ORDER_CONFIRMED } from "./events";

/**
 * All Inngest functions, registered with the serve endpoint at /api/inngest.
 *
 * Planned (RFC §5.5), added as their domain modules are built:
 *   invoice.generate, shipping.create, shipping.reconcile, payment.reconcile,
 *   shipped/delivered/cancelled notifications
 */

/** Gives back stock held by unpaid orders once their hold expires (RFC §9.3). Idempotent. */
const expireReservations = inngest.createFunction(
  { id: "inventory-reservation-expire", triggers: { cron: "*/5 * * * *" } },
  async ({ step }) => {
    const released = await step.run("release-expired", () => releaseExpiredReservations({ limit: 200 }));
    return { released };
  },
);

/**
 * Forwards pending outbox rows to Inngest every minute: the safety net for orders whose
 * "confirmed" event couldn't be sent at checkout time (RFC §5.5, §10).
 */
const dispatchOutboxRows = inngest.createFunction(
  { id: "outbox-dispatch", triggers: { cron: "* * * * *" } },
  async ({ step }) => {
    return step.run("forward-pending", () =>
      dispatchOutbox(async (event) => {
        await inngest.send(event);
      }),
    );
  },
);

/**
 * Order confirmed → email (and SMS, once enabled). Each step retries on its own, so a
 * failed SMS never re-sends the email, and re-running an event sends nothing twice.
 */
const orderConfirmedNotifications = inngest.createFunction(
  { id: "order-confirmed-notifications", triggers: { event: ORDER_CONFIRMED }, retries: 5 },
  async ({ event, step }) => {
    const orderId = String(event.data.orderId ?? "");
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(orderId)) return { skipped: "invalid_order_id" };

    const email = await step.run("send-email", () => sendOrderConfirmedEmail(orderId));
    const sms = await step.run("send-sms", () => sendOrderConfirmedSms(orderId));
    await step.run("mark-outbox-processed", () => markOutboxProcessed(`order.confirmed:${orderId}`));
    return { email, sms };
  },
);

export const functions: InngestFunction.Any[] = [expireReservations, dispatchOutboxRows, orderConfirmedNotifications];
