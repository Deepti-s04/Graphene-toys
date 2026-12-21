import "server-only";

import { formatInr } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { shipmentUpdateTemplate, type ShipmentMilestone } from "@/server/emails/templates";
import { siteUrl } from "@/server/emails/layout";
import { sendWhatsApp, type WhatsAppTemplateName } from "@/server/providers/whatsapp";
import { sendEmailNotification } from "@/server/services/notifications";

/**
 * Tells the customer where their parcel is (ADR-050): by email, and by WhatsApp once the client
 * has switched it on. Sent once per milestone, so re-reading the same tracking never repeats a
 * message. A failure here is logged and never stops the tracking sync.
 *
 * WhatsApp templates to get approved by Meta (utility, English), with the variables used:
 *  order_shipped          "Hi {{1}}, your Graphene Toys order {{2}} is on its way! Track it here: {{3}}"
 *  order_out_for_delivery "Hi {{1}}, your order {{2}} is out for delivery today. Amount to pay on delivery: {{3}}"
 *  order_delivered        "Hi {{1}}, your order {{2}} has been delivered. We hope they love it! Details: {{3}}"
 *  order_delivery_attempt "Hi {{1}}, we couldn't deliver order {{2}}: {{3}}. The courier will try again soon."
 */

const WHATSAPP_TEMPLATE: Record<ShipmentMilestone, WhatsAppTemplateName> = {
  shipped: "order_shipped",
  out_for_delivery: "order_out_for_delivery",
  delivered: "order_delivered",
  attempt_failed: "order_delivery_attempt",
};

const PLACEHOLDER_EMAIL_DOMAIN = "@phone.graphenetoy.invalid";
const dateFormat = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

async function alreadySent(orderId: string, channel: "EMAIL" | "WHATSAPP", templateKey: string): Promise<boolean> {
  const row = await prisma.notification.findFirst({
    where: { orderId, channel, templateKey, status: { in: ["SENT", "SUPPRESSED", "DELIVERED"] } },
    select: { id: true },
  });
  return Boolean(row);
}

export async function notifyShipmentMilestone(shipmentId: string, milestone: ShipmentMilestone): Promise<void> {
  const shipment = await prisma.shipment.findUnique({
    where: { id: shipmentId },
    include: { order: { include: { user: { select: { id: true, name: true, email: true } } } }, events: { orderBy: { eventTime: "desc" }, take: 1 } },
  });
  if (!shipment?.awbNumber) return;
  const { order } = shipment;
  const address = (order.deliveryAddressSnapshot ?? {}) as { phone?: string };
  const templateKey = `shipment.${milestone}`;
  const trackUrl = siteUrl(`/account/orders/${encodeURIComponent(order.orderNumber)}`);
  const cashDueRupees = order.paymentMethod === "COD" ? Math.max(0, order.totalPaise - order.advancePaise) : 0;
  const cashDue = cashDueRupees > 0 ? formatInr(cashDueRupees) : null;
  const lastEvent = shipment.events[0];

  // Email
  try {
    if (!order.user.email.endsWith(PLACEHOLDER_EMAIL_DOMAIN) && !(await alreadySent(order.id, "EMAIL", templateKey))) {
      await sendEmailNotification({
        templateKey: templateKey as "shipment.shipped",
        to: order.user.email,
        userId: order.user.id,
        orderId: order.id,
        idempotencyKey: `shipment-${shipment.id}-${milestone}`,
        email: shipmentUpdateTemplate({
          milestone,
          name: order.user.name,
          orderNumber: order.orderNumber,
          awb: shipment.awbNumber,
          location: shipment.lastLocation,
          expectedDelivery: shipment.expectedDeliveryAt ? dateFormat.format(shipment.expectedDeliveryAt) : null,
          detail: milestone === "attempt_failed" ? (lastEvent?.instructions ?? lastEvent?.rawStatus ?? null) : null,
          cashDue,
          trackUrl,
        }),
      });
    }
  } catch (error) {
    console.error(`[shipment-notifications] email ${templateKey} failed for ${order.orderNumber}`, error);
  }

  // WhatsApp
  try {
    if (address.phone && !(await alreadySent(order.id, "WHATSAPP", templateKey))) {
      const first = order.user.name.trim().split(/\s+/)[0] || "there";
      const third =
        milestone === "shipped" ? trackUrl : milestone === "out_for_delivery" ? (cashDue ?? "Nothing, it's already paid") : milestone === "delivered" ? trackUrl : (lastEvent?.instructions ?? "the courier couldn't reach you");
      const sent = await sendWhatsApp({ to: address.phone, template: WHATSAPP_TEMPLATE[milestone], params: [first, order.orderNumber, third] });
      await prisma.notification.create({
        data: {
          channel: "WHATSAPP",
          templateKey,
          userId: order.user.id,
          orderId: order.id,
          recipientMasked: `+91••••••${address.phone.slice(-4)}`,
          provider: sent.provider,
          providerMessageId: sent.providerMessageId,
          // "console" means WhatsApp is off: nothing was delivered.
          status: sent.provider === "console" ? "SUPPRESSED" : "SENT",
          sentAt: sent.provider === "console" ? null : new Date(),
        },
      });
    }
  } catch (error) {
    console.error(`[shipment-notifications] whatsapp ${templateKey} failed for ${order.orderNumber}`, error);
  }
}
