import "server-only";

import type { OrderStatus, ShipmentStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import { STATUS_LABEL } from "./tracking-map";

/**
 * What a shopper sees on their order's tracking page (ADR-050): where the parcel is, how far
 * along it is, and the courier's scans, newest first. Always scoped to the signed-in owner.
 */

export type TrackingStepKey = "placed" | "packed" | "shipped" | "out_for_delivery" | "delivered";

export type TrackingView = {
  orderNumber: string;
  placedAt: string;
  orderStatus: OrderStatus;
  paymentMethod: "COD" | "ONLINE";
  totalPaise: number;
  advancePaise: number;
  dueOnDeliveryPaise: number;
  address: { name: string; lines: string[] };
  items: { id: string; name: string; variant: string | null; quantity: number; unitPricePaise: number }[];
  parcel: {
    awb: string;
    statusLabel: string;
    expectedDeliveryAt: string | null;
    lastLocation: string | null;
    lastEventAt: string | null;
    trackUrl: string;
    problem: string | null;
  } | null;
  /** How far along: the index of the last reached step (0-4), or -1 if cancelled. */
  reached: number;
  steps: { key: TrackingStepKey; label: string; at: string | null }[];
  events: { id: string; at: string; label: string; detail: string | null; location: string | null; status: ShipmentStatus }[];
};

const STEP_LABELS: Record<TrackingStepKey, string> = {
  placed: "Order placed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

export async function getTrackingView(userId: string, orderNumber: string): Promise<TrackingView | null> {
  const order = await prisma.order.findFirst({
    where: { orderNumber, userId, status: { not: "PENDING_PAYMENT" } },
    include: {
      items: { orderBy: { createdAt: "asc" } },
      shipments: { where: { status: { not: "CANCELLED" }, awbNumber: { not: null } }, orderBy: { createdAt: "desc" }, take: 1, include: { events: { orderBy: { eventTime: "desc" }, take: 60 } } },
    },
  });
  if (!order) return null;

  const shipment = order.shipments[0] ?? null;
  const a = (order.deliveryAddressSnapshot ?? {}) as { fullName?: string; line1?: string; line2?: string | null; landmark?: string | null; city?: string; state?: string; pincode?: string; phone?: string };
  const events = shipment?.events ?? [];
  const firstWith = (...statuses: ShipmentStatus[]) => events.filter((e) => statuses.includes(e.normalizedStatus)).at(-1)?.eventTime ?? null;

  const done = {
    packed: ["PROCESSING", "READY_TO_SHIP", "SHIPPED", "DELIVERED"].includes(order.status) || Boolean(shipment),
    shipped: order.status === "SHIPPED" || order.status === "DELIVERED" || Boolean(shipment?.pickedUpAt),
    out: shipment?.status === "OUT_FOR_DELIVERY" || shipment?.status === "DELIVERED" || order.status === "DELIVERED" || events.some((e) => e.normalizedStatus === "OUT_FOR_DELIVERY"),
    delivered: order.status === "DELIVERED" || shipment?.status === "DELIVERED",
  };
  const reached = order.status === "CANCELLED" ? -1 : done.delivered ? 4 : done.out ? 3 : done.shipped ? 2 : done.packed ? 1 : 0;

  const problemStatuses: ShipmentStatus[] = ["DELIVERY_ATTEMPTED", "NDR", "EXCEPTION", "RTO_INITIATED", "RTO_IN_TRANSIT", "RTO_DELIVERED"];
  const latestIssue = shipment && problemStatuses.includes(shipment.status) ? (events.find((e) => e.normalizedStatus === shipment.status) ?? null) : null;

  const placedAt = order.createdAt;
  return {
    orderNumber: order.orderNumber,
    placedAt: placedAt.toISOString(),
    orderStatus: order.status,
    paymentMethod: order.paymentMethod,
    totalPaise: order.totalPaise,
    advancePaise: order.advancePaise,
    dueOnDeliveryPaise: order.paymentMethod === "COD" ? Math.max(0, order.totalPaise - order.advancePaise) : 0,
    address: {
      name: a.fullName ?? "",
      lines: [[a.line1, a.line2].filter(Boolean).join(", "), a.landmark ? `Landmark: ${a.landmark}` : "", [a.city, a.state].filter(Boolean).join(", ") + (a.pincode ? ` ${a.pincode}` : "")].filter(Boolean),
    },
    items: order.items.map((i) => ({ id: i.id, name: i.productNameSnapshot, variant: i.variantNameSnapshot, quantity: i.quantity, unitPricePaise: i.unitPricePaise })),
    parcel: shipment?.awbNumber
      ? {
          awb: shipment.awbNumber,
          statusLabel: STATUS_LABEL[shipment.status],
          expectedDeliveryAt: shipment.expectedDeliveryAt?.toISOString() ?? null,
          lastLocation: shipment.lastLocation,
          lastEventAt: shipment.lastEventAt?.toISOString() ?? null,
          trackUrl: `https://www.delhivery.com/track-v2/package/${encodeURIComponent(shipment.awbNumber)}`,
          problem: latestIssue ? (latestIssue.instructions ?? STATUS_LABEL[latestIssue.normalizedStatus]) : null,
        }
      : null,
    reached,
    steps: [
      { key: "placed", label: STEP_LABELS.placed, at: placedAt.toISOString() },
      { key: "packed", label: STEP_LABELS.packed, at: shipment?.manifestedAt?.toISOString() ?? null },
      { key: "shipped", label: STEP_LABELS.shipped, at: shipment?.pickedUpAt?.toISOString() ?? firstWith("PICKED_UP", "IN_TRANSIT")?.toISOString() ?? null },
      { key: "out_for_delivery", label: STEP_LABELS.out_for_delivery, at: firstWith("OUT_FOR_DELIVERY")?.toISOString() ?? null },
      { key: "delivered", label: STEP_LABELS.delivered, at: shipment?.deliveredAt?.toISOString() ?? null },
    ],
    events: events.map((e) => ({ id: e.id, at: e.eventTime.toISOString(), label: STATUS_LABEL[e.normalizedStatus], detail: e.instructions, location: e.location, status: e.normalizedStatus })),
  };
}
