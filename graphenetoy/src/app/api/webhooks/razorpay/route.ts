import { after } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { HANDLED_WEBHOOK_EVENTS as HANDLED, processWebhookEvent } from "@/modules/checkout/webhooks";
import { isRazorpayConfigured, verifyWebhookSignature } from "@/server/providers/razorpay";

// POST /api/webhooks/razorpay (RFC §6.6, rule 9): verify the HMAC over the raw body →
// persist the event under a unique id → answer 200 → process after the response.
// Processing re-fetches the payment from Razorpay and goes through the same idempotent
// `applyPaymentState` as the browser's verify call, so duplicates and out-of-order
// events change nothing.

type RazorpayEvent = {
  event?: string;
  payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
};

export async function POST(request: Request) {
  if (!isRazorpayConfigured()) return new Response(null, { status: 503 });

  const rawBody = await request.text();
  let signed = false;
  try {
    signed = verifyWebhookSignature(rawBody, request.headers.get("x-razorpay-signature"));
  } catch (error) {
    console.error("[razorpay-webhook] RAZORPAY_WEBHOOK_SECRET is not set", error);
    return new Response(null, { status: 503 });
  }
  if (!signed) return new Response(null, { status: 400 });

  let event: RazorpayEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayEvent;
  } catch {
    return new Response(null, { status: 400 });
  }
  const eventType = event.event ?? "unknown";
  const paymentId = event.payload?.payment?.entity?.id;
  const providerOrderId = event.payload?.payment?.entity?.order_id;
  // Razorpay sends a unique id per event; fall back to type+payment for older setups.
  const providerEventId = request.headers.get("x-razorpay-event-id") ?? `${eventType}:${paymentId ?? "none"}`;

  let record: { id: string };
  try {
    record = await prisma.webhookEvent.create({
      data: {
        provider: "RAZORPAY",
        providerEventId,
        eventType,
        signatureValid: true,
        processingStatus: HANDLED.has(eventType) && paymentId && providerOrderId ? "ACCEPTED" : "PROCESSED",
        payloadReference: paymentId ?? null,
      },
      select: { id: true },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // Already have it. If an earlier attempt failed or was cut off, process it again now.
      const known = await prisma.webhookEvent.findUnique({
        where: { provider_providerEventId: { provider: "RAZORPAY", providerEventId } },
        select: { id: true, processingStatus: true, payloadReference: true, receivedAt: true },
      });
      const stale = known && ["ACCEPTED", "PROCESSING"].includes(known.processingStatus) && Date.now() - known.receivedAt.getTime() > 5 * 60_000;
      if (known?.payloadReference && HANDLED.has(eventType) && (known.processingStatus === "FAILED" || stale)) {
        after(() => processWebhookEvent(known.id));
        return Response.json({ ok: true, duplicate: true, retried: true });
      }
      return Response.json({ ok: true, duplicate: true });
    }
    throw error;
  }

  if (HANDLED.has(eventType) && paymentId && providerOrderId) {
    // A failure is recorded as FAILED, and the reconcile cron (Inngest) retries it: Razorpay
    // won't redeliver an event we answered with 200.
    after(() => processWebhookEvent(record.id));
  }

  return Response.json({ ok: true });
}
