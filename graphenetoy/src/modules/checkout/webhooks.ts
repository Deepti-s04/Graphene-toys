import "server-only";

import { prisma } from "@/lib/prisma";
import { fetchRazorpayPayment, type RazorpayPaymentState } from "@/server/providers/razorpay";

import { applyPaymentState } from "./service";

// Razorpay webhook processing (RFC §6.6, §10). The route saves each event and answers 200 at once,
// then processes it in the background. Razorpay stops redelivering after a 200, so an event whose
// background processing failed would otherwise be lost: `reconcileWebhookEvents` (an Inngest cron)
// retries those, which keeps a captured payment from being missed.

export const HANDLED_WEBHOOK_EVENTS = new Set(["payment.authorized", "payment.captured", "payment.failed", "order.paid"]);

/** How long an event keeps being retried (Razorpay itself retries for about a day). */
const RETRY_WINDOW_MS = 24 * 60 * 60_000;
/** An event still ACCEPTED or PROCESSING after this long was probably cut off (a function timeout). */
const STALE_MS = 5 * 60_000;

type FetchPayment = (paymentId: string) => Promise<RazorpayPaymentState>;

/**
 * Processes one saved event: re-fetches the payment from Razorpay (the provider's current state,
 * not the event's snapshot) and applies it. Idempotent: `applyPaymentState` locks the order and never
 * regresses a captured payment. Returns the status it ended in.
 */
export async function processWebhookEvent(eventId: string, fetchPayment: FetchPayment = fetchRazorpayPayment): Promise<"PROCESSED" | "FAILED"> {
  const event = await prisma.webhookEvent.findUniqueOrThrow({ where: { id: eventId } });
  const paymentId = event.payloadReference;
  try {
    await prisma.webhookEvent.update({ where: { id: eventId }, data: { processingStatus: "PROCESSING" } });
    if (!paymentId) throw new Error("event has no payment id");
    const payment = await fetchPayment(paymentId);
    if (!payment.orderId) {
      // A payment that isn't ours (no Razorpay order): nothing to apply.
      await prisma.webhookEvent.update({ where: { id: eventId }, data: { processingStatus: "PROCESSED", processedAt: new Date(), lastErrorCode: "NO_ORDER" } });
      return "PROCESSED";
    }
    await applyPaymentState(payment.orderId, payment);
    await prisma.webhookEvent.update({ where: { id: eventId }, data: { processingStatus: "PROCESSED", processedAt: new Date(), lastErrorCode: null } });
    return "PROCESSED";
  } catch (error) {
    console.error("[razorpay-webhook] processing failed", error);
    await prisma.webhookEvent
      .update({ where: { id: eventId }, data: { processingStatus: "FAILED", lastErrorCode: "PROCESSING_ERROR" } })
      .catch(() => {});
    return "FAILED";
  }
}

/** Retries events whose processing failed or was cut off. Runs every few minutes. */
export async function reconcileWebhookEvents(
  options: { limit?: number; fetchPayment?: FetchPayment } = {},
): Promise<{ retried: number; processed: number; failed: number }> {
  const now = Date.now();
  const stuck = await prisma.webhookEvent.findMany({
    where: {
      provider: "RAZORPAY",
      eventType: { in: [...HANDLED_WEBHOOK_EVENTS] },
      payloadReference: { not: null },
      receivedAt: { gt: new Date(now - RETRY_WINDOW_MS) },
      OR: [
        { processingStatus: "FAILED" },
        { processingStatus: { in: ["ACCEPTED", "PROCESSING"] }, receivedAt: { lt: new Date(now - STALE_MS) } },
      ],
    },
    orderBy: { receivedAt: "asc" },
    take: options.limit ?? 25,
    select: { id: true },
  });
  let processed = 0;
  let failed = 0;
  for (const { id } of stuck) {
    const outcome = await processWebhookEvent(id, options.fetchPayment);
    if (outcome === "PROCESSED") processed++;
    else failed++;
  }
  return { retried: stuck.length, processed, failed };
}
