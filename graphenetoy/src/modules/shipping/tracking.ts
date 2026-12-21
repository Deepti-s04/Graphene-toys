import "server-only";

import type { Prisma, ShipmentStatus } from "@/generated/prisma/client";
import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { MAX_AWBS_PER_TRACKING_REQUEST, trackShipments } from "@/server/providers/delhivery";
import { notifyShipmentMilestone } from "@/server/services/shipment-notifications";
import type { ShipmentMilestone } from "@/server/emails/templates";

import { FINISHED, mapShipment, mapTracking, type TrackedShipment } from "./tracking-map";

/**
 * Keeps our shipments in step with Delhivery (ADR-050): a scheduled job reads tracking for every
 * open parcel, and the Scan Push webhook feeds the same code. For each parcel it stores the new
 * scans as events (never twice), updates the overall status and expected delivery, moves the order
 * to Shipped / Delivered, and sends the customer a message at each milestone.
 */

const ON_ITS_WAY: ShipmentStatus[] = ["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERY_ATTEMPTED", "NDR", "EXCEPTION"];
const BEFORE_SHIPPED = ["CONFIRMED", "PROCESSING", "READY_TO_SHIP"] as const;

type Applied = { changed: boolean; milestones: ShipmentMilestone[] };

/** Saves one parcel's tracking. Safe to run twice with the same data. */
export async function applyTracking(shipmentId: string, tracked: TrackedShipment): Promise<Applied> {
  const applied = await prisma.$transaction(async (tx): Promise<Applied & { notify: boolean }> => {
    await tx.$queryRaw`SELECT "id" FROM "Shipment" WHERE "id" = ${shipmentId} FOR UPDATE`;
    const shipment = await tx.shipment.findUnique({ where: { id: shipmentId }, include: { order: { select: { id: true, status: true, orderNumber: true } } } });
    if (!shipment) return { changed: false, milestones: [], notify: false };

    const previous = shipment.status;
    // A finished parcel stays finished, whatever a late scan says.
    const next: ShipmentStatus = FINISHED.includes(previous) ? previous : tracked.status;

    const created = tracked.events.length
      ? await tx.shipmentEvent.createMany({
          data: tracked.events.map((e) => ({
            shipmentId,
            dedupeKey: e.dedupeKey,
            nslCode: null,
            scanType: e.scanType,
            rawStatus: e.rawStatus,
            normalizedStatus: e.status,
            location: e.location,
            instructions: e.detail,
            eventTime: e.at,
          })),
          skipDuplicates: true,
        })
      : { count: 0 };

    const data: Prisma.ShipmentUpdateInput = { lastTrackedAt: new Date(), lastProviderStatus: tracked.rawStatus ?? undefined };
    if (next !== previous) data.status = next;
    if (tracked.lastLocation !== null) data.lastLocation = tracked.lastLocation;
    if (tracked.lastEventAt) data.lastEventAt = tracked.lastEventAt;
    if (tracked.expectedDeliveryAt) data.expectedDeliveryAt = tracked.expectedDeliveryAt;
    if (tracked.pickedUpAt && !shipment.pickedUpAt) data.pickedUpAt = tracked.pickedUpAt;
    if (tracked.deliveredAt && !shipment.deliveredAt) data.deliveredAt = tracked.deliveredAt;
    await tx.shipment.update({ where: { id: shipmentId }, data });

    // The order follows the parcel: picked up → Shipped, delivered → Delivered.
    let orderMovedToShipped = false;
    const orderStatus = shipment.order.status;
    if (next === "DELIVERED" && ([...BEFORE_SHIPPED, "SHIPPED"] as string[]).includes(orderStatus)) {
      await tx.order.update({ where: { id: shipment.order.id }, data: { status: "DELIVERED" } });
      await tx.auditLog.create({ data: { action: "order.delivered", targetType: "Order", targetId: shipment.order.id, reason: "Delhivery delivered the parcel." } });
    } else if ((ON_ITS_WAY.includes(next) || tracked.pickedUpAt) && (BEFORE_SHIPPED as readonly string[]).includes(orderStatus) && !["CANCELLED", "UNKNOWN"].includes(next)) {
      await tx.order.update({ where: { id: shipment.order.id }, data: { status: "SHIPPED" } });
      await tx.auditLog.create({ data: { action: "order.shipped", targetType: "Order", targetId: shipment.order.id, reason: "Delhivery picked up the parcel." } });
      orderMovedToShipped = true;
    }
    if (next !== previous && ["RTO_INITIATED", "RTO_IN_TRANSIT", "RTO_DELIVERED"].includes(next)) {
      await tx.auditLog.create({ data: { action: "shipment.rto", targetType: "Order", targetId: shipment.order.id, reason: "Delhivery is returning the parcel to the seller. The customer wasn't reached.", metadata: { awb: shipment.awbNumber, status: next } } });
    }

    const milestones: ShipmentMilestone[] = [];
    if (next === "DELIVERED" && previous !== "DELIVERED") milestones.push("delivered");
    else {
      if (orderMovedToShipped) milestones.push("shipped");
      if (next === "OUT_FOR_DELIVERY" && previous !== "OUT_FOR_DELIVERY") milestones.push("out_for_delivery");
      if ((next === "DELIVERY_ATTEMPTED" || next === "NDR") && previous !== "DELIVERY_ATTEMPTED" && previous !== "NDR") milestones.push("attempt_failed");
    }
    return { changed: created.count > 0 || next !== previous, milestones, notify: milestones.length > 0 };
  });

  // Messages go out after the save, one at a time; each is best effort.
  for (const milestone of applied.milestones) await notifyShipmentMilestone(shipmentId, milestone);
  return { changed: applied.changed, milestones: applied.milestones };
}

export type SyncResult = { checked: number; updated: number; milestones: number; errors: number; skipped?: "not_configured" };

/** Reads Delhivery's tracking for open parcels. Read-only on Delhivery's side, so it always runs for real. */
export async function syncOpenShipments(options: { shipmentIds?: string[]; minAgeMinutes?: number } = {}): Promise<SyncResult> {
  const env = getEnv();
  if (!env.DELHIVERY_API_TOKEN || !env.DELHIVERY_BASE_URL) return { checked: 0, updated: 0, milestones: 0, errors: 0, skipped: "not_configured" };

  const cutoff = new Date(Date.now() - (options.minAgeMinutes ?? 10) * 60_000);
  const open = await prisma.shipment.findMany({
    where: {
      awbNumber: { not: null },
      status: { notIn: FINISHED },
      ...(options.shipmentIds ? { id: { in: options.shipmentIds } } : { OR: [{ lastTrackedAt: null }, { lastTrackedAt: { lt: cutoff } }] }),
    },
    select: { id: true, awbNumber: true },
    orderBy: { lastTrackedAt: { sort: "asc", nulls: "first" } },
    take: 200,
  });

  const result: SyncResult = { checked: open.length, updated: 0, milestones: 0, errors: 0 };
  for (let i = 0; i < open.length; i += MAX_AWBS_PER_TRACKING_REQUEST) {
    const batch = open.slice(i, i + MAX_AWBS_PER_TRACKING_REQUEST);
    let tracked: TrackedShipment[];
    try {
      tracked = mapTracking(await trackShipments(batch.map((s) => s.awbNumber!)));
    } catch (error) {
      result.errors += batch.length;
      console.error("[shipping] tracking request failed", error instanceof Error ? error.message : error);
      continue;
    }
    const byAwb = new Map(tracked.map((t) => [t.awb, t]));
    for (const shipment of batch) {
      const t = byAwb.get(shipment.awbNumber!);
      if (!t) {
        await prisma.shipment.update({ where: { id: shipment.id }, data: { lastTrackedAt: new Date() } }); // not in Delhivery's answer yet
        continue;
      }
      try {
        const applied = await applyTracking(shipment.id, t);
        if (applied.changed) result.updated++;
        result.milestones += applied.milestones.length;
      } catch (error) {
        result.errors++;
        console.error(`[shipping] couldn't save tracking for ${shipment.awbNumber}`, error instanceof Error ? error.message : error);
      }
    }
  }
  return result;
}

/** Refreshes one order's parcels right now (the admin "Refresh tracking" button). */
export async function syncOrderShipments(orderId: string): Promise<SyncResult> {
  const ids = (await prisma.shipment.findMany({ where: { orderId, awbNumber: { not: null } }, select: { id: true } })).map((s) => s.id);
  if (ids.length === 0) return { checked: 0, updated: 0, milestones: 0, errors: 0 };
  return syncOpenShipments({ shipmentIds: ids, minAgeMinutes: 0 });
}

/** One Scan Push from Delhivery's webhook. Returns false if it isn't about a parcel of ours. */
export async function applyPushPayload(raw: unknown): Promise<boolean> {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const tracked = mapShipment({ Shipment: body.Shipment ?? body });
  if (!tracked) return false;
  const shipment = await prisma.shipment.findFirst({ where: { awbNumber: tracked.awb }, select: { id: true } });
  if (!shipment) return false;
  await applyTracking(shipment.id, tracked);
  return true;
}
