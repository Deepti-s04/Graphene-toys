import "server-only";

import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/server/api/errors";
import { DelhiveryError, pickupRequestBody, requestPickup } from "@/server/providers/delhivery";

import { isDryRun } from "./service";

/**
 * Asks Delhivery to send a courier to the warehouse for every parcel that is booked but not yet
 * collected. One request covers all of them (Delhivery takes a parcel count per day). Dry run by
 * default, like shipment creation: it shows the request and sends nothing.
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const WAITING = { status: "MANIFESTED" as const, awbNumber: { not: null }, pickupRequests: { none: {} } };

/** Tomorrow's date in India (YYYY-MM-DD): the default pickup day. */
export function tomorrowInIndia(): string {
  return new Date(Date.now() + IST_OFFSET_MS + 24 * 3600e3).toISOString().slice(0, 10);
}

export async function listAwaitingPickup() {
  return prisma.shipment.findMany({
    where: WAITING,
    orderBy: { createdAt: "asc" },
    select: { id: true, awbNumber: true, createdAt: true, order: { select: { id: true, orderNumber: true } } },
  });
}

export type PickupResult =
  | { mode: "dry-run"; request: ReturnType<typeof pickupRequestBody>; orders: string[] }
  | { mode: "live"; pickupId: string | null; count: number };

export async function requestPickupForWaiting(adminId: string, input: { date: string; time: string }): Promise<PickupResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) {
    throw new AppError("VALIDATION_ERROR", "Choose a pickup date and a time like 11:00.");
  }
  const scheduledFor = new Date(`${input.date}T${input.time}:00+05:30`);
  const todayIst = new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
  if (input.date < todayIst) throw new AppError("VALIDATION_ERROR", "The pickup date can't be in the past.");
  if (scheduledFor.getTime() < Date.now() - 60_000) throw new AppError("VALIDATION_ERROR", "That pickup time has already passed today.");

  const env = getEnv();
  const pickupLocationName = env.DELHIVERY_PICKUP_LOCATION_NAME?.trim() ?? "";
  if (!pickupLocationName) throw new AppError("SERVICE_UNAVAILABLE", "The pickup location isn't configured (DELHIVERY_PICKUP_LOCATION_NAME).");

  const waiting = await listAwaitingPickup();
  if (waiting.length === 0) throw new AppError("CONFLICT", "No parcels are waiting for pickup.");
  const request = pickupRequestBody({ date: input.date, time: `${input.time}:00`, pickupLocationName, packageCount: waiting.length });

  if (isDryRun()) {
    await prisma.auditLog.create({
      data: { actorId: adminId, action: "pickup.dry_run", targetType: "Pickup", targetId: "dry-run", metadata: { count: waiting.length, date: input.date, time: input.time } },
    });
    return { mode: "dry-run", request, orders: waiting.map((w) => w.order.orderNumber) };
  }

  if (!env.DELHIVERY_API_TOKEN || !env.DELHIVERY_BASE_URL) throw new AppError("SERVICE_UNAVAILABLE", "Delhivery isn't set up (token or address missing).");
  let pickupId: string | null;
  try {
    ({ pickupId } = await requestPickup({ date: input.date, time: `${input.time}:00`, pickupLocationName, packageCount: waiting.length }));
  } catch (error) {
    const message = error instanceof DelhiveryError ? error.message : "Delhivery couldn't be reached.";
    throw new AppError("SERVICE_UNAVAILABLE", `${message} No pickup was scheduled; you can try again.`);
  }

  await prisma.$transaction(async (tx) => {
    const pickup = await tx.pickupRequest.create({
      data: { providerPickupId: pickupId, pickupLocationName, scheduledDate: scheduledFor, status: "SCHEDULED", createdByUserId: adminId },
      select: { id: true },
    });
    await tx.pickupRequestShipment.createMany({ data: waiting.map((w) => ({ pickupRequestId: pickup.id, shipmentId: w.id })) });
    await tx.shipment.updateMany({ where: { id: { in: waiting.map((w) => w.id) }, status: "MANIFESTED" }, data: { status: "PICKUP_SCHEDULED" } });
    await tx.shipmentEvent.createMany({
      data: waiting.map((w) => ({
        shipmentId: w.id,
        dedupeKey: `pickup-requested-${pickup.id}`,
        rawStatus: "Pickup scheduled",
        normalizedStatus: "PICKUP_SCHEDULED" as const,
        instructions: `Pickup requested for ${input.date} around ${input.time}.`,
        eventTime: new Date(),
      })),
      skipDuplicates: true,
    });
    await tx.auditLog.create({
      data: { actorId: adminId, action: "pickup.request", targetType: "Pickup", targetId: pickup.id, metadata: { count: waiting.length, date: input.date, time: input.time, pickupId } },
    });
  });
  return { mode: "live", pickupId, count: waiting.length };
}
