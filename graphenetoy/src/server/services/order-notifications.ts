import "server-only";

import { giftItemLabel, readGiftPackSnapshot } from "@/modules/checkout/gift-pack";
import { prisma } from "@/lib/prisma";
import { orderConfirmedTemplate } from "@/server/emails/templates";
import { siteUrl } from "@/server/emails/layout";
import { sendEmailNotification } from "@/server/services/notifications";
import { sendSms } from "@/server/providers/sms";

/**
 * Customer notifications for an order (RFC §6.9). Run from Inngest (retried with backoff),
 * never from the checkout request: an email or SMS outage can't fail an order.
 *
 * Each function is safe to run again for the same order: it checks the `Notification`
 * table first and skips what was already sent (RFC §10).
 */

/** Phone sign-ups get `<phone>@phone.graphenetoy.invalid` (ADR-009); `.test` is reserved too. */
function isDeliverableEmail(address: string): boolean {
  const domain = address.split("@")[1]?.toLowerCase() ?? "";
  return Boolean(domain) && !domain.endsWith(".invalid") && !domain.endsWith(".test");
}

export type NotifyResult = { status: "sent" | "skipped"; reason?: string };

async function alreadyHandled(orderId: string, channel: "EMAIL" | "SMS", templateKey: string): Promise<boolean> {
  const done = await prisma.notification.findFirst({
    where: { orderId, channel, templateKey, status: { in: ["SENT", "DELIVERED", "SUPPRESSED"] } },
    select: { id: true },
  });
  return Boolean(done);
}

/** "Your order is confirmed" email to the account's email address. */
export async function sendOrderConfirmedEmail(orderId: string): Promise<NotifyResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { id: true, name: true, email: true } },
      items: { orderBy: { createdAt: "asc" } },
      paymentAttempts: { where: { status: "CAPTURED" }, orderBy: { capturedAt: "desc" }, take: 1 },
    },
  });
  if (!order) return { status: "skipped", reason: "order_not_found" };
  // Only confirmed orders: never tell someone their order is confirmed when it isn't.
  if (order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") return { status: "skipped", reason: "order_not_confirmed" };
  if (!isDeliverableEmail(order.user.email)) return { status: "skipped", reason: "no_deliverable_email" };
  if (await alreadyHandled(order.id, "EMAIL", "order.confirmed")) return { status: "skipped", reason: "already_sent" };

  const address = order.deliveryAddressSnapshot as {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string | null;
    landmark?: string | null;
    city: string;
    state: string;
    pincode: string;
  };
  const methodLabels: Record<string, string> = { upi: "UPI", card: "card", netbanking: "net banking", wallet: "a wallet" };

  await sendEmailNotification({
    templateKey: "order.confirmed",
    to: order.user.email,
    userId: order.user.id,
    orderId: order.id,
    idempotencyKey: `order-confirmed-email/${order.id}`,
    email: orderConfirmedTemplate({
      orderNumber: order.orderNumber,
      name: order.user.name,
      items: order.items.map((item) => ({
        name: item.productNameSnapshot,
        variant: item.variantNameSnapshot,
        quantity: item.quantity,
        lineTotalPaise: item.lineTotalPaise,
      })),
      subtotalPaise: order.subtotalPaise,
      shippingPaise: order.shippingPaise,
      codFeePaise: order.codFeePaise,
      discountPaise: order.discountPaise,
      advancePaise: order.advancePaise,
      giftPackPaise: order.giftPackPaise,
      giftPackItems: (readGiftPackSnapshot(order.giftPackSnapshot)?.items ?? []).map((item) => giftItemLabel(item)),
      totalPaise: order.totalPaise,
      paymentMethod: order.paymentMethod,
      paidWith: methodLabels[order.paymentAttempts[0]?.method ?? ""] ?? null,
      address: {
        fullName: address.fullName,
        phone: address.phone,
        lines: [
          [address.line1, address.line2, address.landmark].filter(Boolean).join(", "),
          `${address.city}, ${address.state} ${address.pincode}`,
        ],
      },
      orderUrl: siteUrl(`/checkout/success?order=${encodeURIComponent(order.orderNumber)}`),
    }),
  });
  return { status: "sent" };
}

/**
 * "Your order is confirmed" SMS to the delivery address's mobile number.
 *
 * NOT ENABLED YET: waiting for the client's SMS setup. To finish it:
 *  1. Register with DLT (TRAI): entity, sender ID (6 letters, e.g. GRPHTY), and get this
 *     message approved as a transactional template (variables as {#var#}).
 *  2. Wire 2Factor in `src/server/providers/sms.ts` (`sendSms` currently only prints in
 *     development and throws elsewhere) and pass the DLT template id.
 *  3. Add an `SMS` branch to `notifications.ts` (or a sibling `sendSmsNotification`) that
 *     records a `Notification` row (channel SMS, masked number, provider id, status) the
 *     way `sendEmailNotification` does for email.
 *  4. Delete the early return below.
 * The Inngest function already calls this after the email step, so nothing else changes.
 */
export async function sendOrderConfirmedSms(orderId: string): Promise<NotifyResult> {
  const SMS_ENABLED = false; // flip together with steps 1–4 above
  if (!SMS_ENABLED) return { status: "skipped", reason: "sms_not_enabled" };

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNumber: true, totalPaise: true, advancePaise: true, paymentMethod: true, status: true, deliveryAddressSnapshot: true },
  });
  if (!order || order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") {
    return { status: "skipped", reason: "order_not_confirmed" };
  }
  if (await alreadyHandled(order.id, "SMS", "order.confirmed")) return { status: "skipped", reason: "already_sent" };

  const { phone } = order.deliveryAddressSnapshot as { phone: string };
  const rupees = Math.round((order.paymentMethod === "COD" ? order.totalPaise - order.advancePaise : order.totalPaise) / 100).toLocaleString("en-IN");
  // Must match the DLT-approved template word for word, with only the variables changing.
  const text =
    order.paymentMethod === "COD"
      ? `Graphene Toys: Order ${order.orderNumber} confirmed. Pay Rs ${rupees} on delivery. Details: ${siteUrl("/account")}`
      : `Graphene Toys: Order ${order.orderNumber} confirmed. Rs ${rupees} paid. Details: ${siteUrl("/account")}`;
  await sendSms({ to: `+91${phone}`, text });
  return { status: "sent" };
}
