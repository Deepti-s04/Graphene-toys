import "server-only";

import { getEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";
import { DelhiveryError, checkPincodeServiceability, createShipment, fetchLabelLink, findAwbByReference } from "@/server/providers/delhivery";

import { ShipmentPayloadError, buildShipment, type ParcelSize, type ShipmentRequest } from "./payload";

/**
 * Shipments (RFC §6.7, §9.4). "Create shipment" books a parcel with Delhivery for an order that
 * is Ready to ship. By default it is a DRY RUN: the request is built, checked against Delhivery's
 * PIN-code service and shown to the admin, but nothing is sent or saved. Set
 * DELHIVERY_DRY_RUN="false" to create real shipments.
 */

export function isDryRun(): boolean {
  return getEnv().DELHIVERY_DRY_RUN?.trim().toLowerCase() !== "false";
}

function parcelSize(): ParcelSize {
  const env = getEnv();
  const n = (value: string | undefined, fallback: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : fallback;
  };
  return {
    weightGrams: n(env.DELHIVERY_DEFAULT_WEIGHT_G, 500),
    lengthCm: n(env.DELHIVERY_DEFAULT_LENGTH_CM, 25),
    widthCm: n(env.DELHIVERY_DEFAULT_WIDTH_CM, 20),
    heightCm: n(env.DELHIVERY_DEFAULT_HEIGHT_CM, 12),
  };
}

export type ShipmentResult =
  | {
      mode: "dry-run";
      request: ShipmentRequest;
      warnings: string[];
      /** What Delhivery says about the PIN code, or null if the check couldn't run. */
      serviceability: { serviceable: boolean; cod: boolean; prepaid: boolean; city: string | null } | null;
    }
  | { mode: "live"; awb: string; labelUrl: string | null; warnings: string[] };

type Snapshot = {
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string | null;
  landmark?: string | null;
  city?: string;
  state?: string;
  pincode?: string;
};

/** An active shipment blocks a second one. A placeholder with no AWB older than this is a crashed attempt. */
const STALE_PLACEHOLDER_MS = 10 * 60_000;

export function isAutoCreate(): boolean {
  return getEnv().DELHIVERY_AUTO_CREATE?.trim().toLowerCase() !== "false";
}

/** Order states a shipment can be booked from: as soon as it is confirmed, until it is marked shipped. */
export const SHIPPABLE_STATUSES = ["CONFIRMED", "PROCESSING", "READY_TO_SHIP"] as const;

/**
 * A booking call failed. Only a clear refusal from Delhivery means nothing was booked. A timeout, a
 * dropped connection, a 5xx or an unreadable reply can happen AFTER Delhivery created the parcel, so
 * cancelling and retrying could book a second one (a COD parcel would be collected twice). In those
 * cases, and when Delhivery says the reference already exists, look the parcel up by our order number:
 *  - found: use its AWB (the booking did go through);
 *  - not found: it is safe to cancel and retry;
 *  - can't tell: keep the placeholder (so nothing else books), flag the order for a person, and stop.
 * Returns the AWB when the parcel turned out to exist; otherwise throws.
 */
export async function settleFailedBooking(
  error: unknown,
  placeholderId: string,
  orderId: string,
  orderNumber: string,
  lookup: (reference: string) => Promise<string | null> = findAwbByReference,
): Promise<string> {
  const rejection = error instanceof DelhiveryError ? error : null;
  const clearRefusal = Boolean(rejection?.definite);
  const saysDuplicate = Boolean(rejection && /duplicate|already exist/i.test(rejection.message));
  const message = rejection ? rejection.message : "Delhivery couldn't be reached.";

  if (clearRefusal && !saysDuplicate) {
    await prisma.shipment.update({ where: { id: placeholderId }, data: { status: "CANCELLED", lastProviderStatus: message.slice(0, 300) } });
    throw new AppError("CONFLICT", `${message} Nothing was booked. Fix the problem and try again.`);
  }

  // Unclear (or "duplicate"): ask Delhivery whether this order is already booked.
  let found: string | null | "unknown";
  try {
    found = await lookup(orderNumber);
  } catch (lookupError) {
    console.warn("[shipping] reference lookup failed", lookupError instanceof DelhiveryError ? lookupError.message : lookupError);
    found = "unknown";
  }
  if (typeof found === "string" && found !== "unknown") {
    await prisma.auditLog.create({
      data: { action: "shipment.recovered", targetType: "Order", targetId: orderId, metadata: { orderNumber, awb: found, reason: message.slice(0, 200) } },
    });
    return found;
  }
  if (found === null) {
    await prisma.shipment.update({ where: { id: placeholderId }, data: { status: "CANCELLED", lastProviderStatus: message.slice(0, 300) } });
    throw new AppError("SERVICE_UNAVAILABLE", `${message} Delhivery has no parcel for this order, so nothing was booked; you can try again.`);
  }
  await prisma.shipment.update({ where: { id: placeholderId }, data: { lastProviderStatus: `UNCONFIRMED: ${message}`.slice(0, 300) } });
  await prisma.auditLog.create({
    data: { action: "shipment.unconfirmed", targetType: "Order", targetId: orderId, reason: "Delhivery's answer to the booking was lost. Check the Delhivery panel before booking again.", metadata: { orderNumber } },
  });
  throw new AppError("CONFLICT", "We couldn't confirm whether Delhivery booked this parcel. Check the Delhivery panel for this order before booking again.");
}

/** `adminId` is null when the system books it automatically right after the order is confirmed. */
export async function createShipmentForOrder(orderId: string, adminId: string | null): Promise<ShipmentResult> {
  const env = getEnv();
  const pickupName = env.DELHIVERY_PICKUP_LOCATION_NAME?.trim() ?? "";
  const dryRun = isDryRun();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { orderBy: { createdAt: "asc" } }, shipments: true },
  });
  if (!order) throw notFound("Order");
  if (!(SHIPPABLE_STATUSES as readonly string[]).includes(order.status)) {
    throw new AppError("CONFLICT", "A shipment can only be created for a confirmed order that hasn't shipped yet.");
  }
  const now = Date.now();
  const active = order.shipments.find(
    (s) => s.status !== "CANCELLED" && (s.awbNumber || now - s.createdAt.getTime() < STALE_PLACEHOLDER_MS),
  );
  if (active) {
    throw new AppError("CONFLICT", active.awbNumber ? `This order already has a shipment (AWB ${active.awbNumber}).` : "A shipment is already being created for this order. Wait a moment and refresh.");
  }

  const a = (order.deliveryAddressSnapshot ?? {}) as Snapshot;
  let built;
  try {
    built = buildShipment(
      {
        orderNumber: order.orderNumber,
        paymentMethod: order.paymentMethod,
        totalPaise: order.totalPaise,
        advancePaise: order.advancePaise,
        items: order.items.map((item) => ({ name: item.productNameSnapshot, quantity: item.quantity })),
        address: {
          fullName: a.fullName ?? "",
          phone: a.phone ?? "",
          line1: a.line1 ?? "",
          line2: a.line2,
          landmark: a.landmark,
          city: a.city ?? "",
          state: a.state ?? "",
          pincode: a.pincode ?? "",
        },
      },
      pickupName,
      parcelSize(),
    );
  } catch (error) {
    if (error instanceof ShipmentPayloadError) throw new AppError("VALIDATION_ERROR", error.message);
    throw error;
  }
  const shipment = built.request.shipments[0];

  // Does Delhivery deliver there, and can it take cash if this is a COD order?
  let serviceability: Extract<ShipmentResult, { mode: "dry-run" }>["serviceability"] = null;
  if (env.DELHIVERY_API_TOKEN && env.DELHIVERY_BASE_URL) {
    try {
      const check = await checkPincodeServiceability(shipment.pin);
      const raw = (check.raw ?? {}) as { cod?: string; pre_paid?: string; city?: string };
      serviceability = { serviceable: check.serviceable, cod: raw.cod === "Y", prepaid: raw.pre_paid === "Y", city: raw.city ?? null };
    } catch (error) {
      if (!dryRun) throw new AppError("SERVICE_UNAVAILABLE", "Couldn't check the PIN code with Delhivery. Try again in a moment.");
      console.warn("[shipping] pincode check failed in dry run", error instanceof DelhiveryError ? error.message : error);
    }
  }
  const warnings = [...built.warnings];
  if (serviceability) {
    if (!serviceability.serviceable) throw new AppError("CONFLICT", `Delhivery doesn't deliver to PIN code ${shipment.pin}.`);
    if (shipment.payment_mode === "COD" && !serviceability.cod) throw new AppError("CONFLICT", `Delhivery doesn't take cash on delivery at PIN code ${shipment.pin}.`);
    if (shipment.payment_mode === "Prepaid" && !serviceability.prepaid) throw new AppError("CONFLICT", `Delhivery doesn't take prepaid parcels at PIN code ${shipment.pin}.`);
  } else {
    warnings.push("The PIN code wasn't checked with Delhivery (no token set, or the check failed).");
  }

  if (dryRun) {
    // No customer details in the audit row: the admin sees the request, the log only the facts.
    await prisma.auditLog.create({
      data: {
        actorId: adminId ?? undefined,
        action: "shipment.dry_run",
        targetType: "Order",
        targetId: order.id,
        metadata: { orderNumber: order.orderNumber, paymentMode: shipment.payment_mode, codAmountPaise: built.codAmountPaise, pin: shipment.pin, automatic: adminId === null },
      },
    });
    return { mode: "dry-run", request: built.request, warnings, serviceability };
  }

  if (!env.DELHIVERY_API_TOKEN || !env.DELHIVERY_BASE_URL) {
    throw new AppError("SERVICE_UNAVAILABLE", "Delhivery isn't set up (token or address missing).");
  }

  // 1. Claim the order with a placeholder row, so a double click can't book two parcels.
  const placeholder = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${order.id} FOR UPDATE`;
    const existing = await tx.shipment.findFirst({
      where: { orderId: order.id, status: { not: "CANCELLED" }, OR: [{ awbNumber: { not: null } }, { createdAt: { gt: new Date(Date.now() - STALE_PLACEHOLDER_MS) } }] },
      select: { id: true },
    });
    if (existing) throw new AppError("CONFLICT", "This order already has a shipment.");
    return tx.shipment.create({
      data: { orderId: order.id, providerReference: order.orderNumber, pickupLocationName: pickupName, status: "CREATED" },
      select: { id: true },
    });
  });

  // 2. Book it with Delhivery (outside any transaction).
  let awb: string;
  try {
    ({ awb } = await createShipment(built.request));
  } catch (error) {
    awb = await settleFailedBooking(error, placeholder.id, order.id, order.orderNumber);
  }

  // 3. Save the AWB, then the label (the label is best effort: the AWB is what matters).
  await prisma.$transaction(async (tx) => {
    await tx.shipment.update({ where: { id: placeholder.id }, data: { awbNumber: awb, status: "MANIFESTED", manifestedAt: new Date() } });
    await tx.auditLog.create({
      data: { actorId: adminId ?? undefined, action: "shipment.create", targetType: "Order", targetId: order.id, metadata: { orderNumber: order.orderNumber, awb, automatic: adminId === null } },
    });
  });
  let labelUrl: string | null = null;
  try {
    labelUrl = await fetchLabelLink(awb);
    if (labelUrl) await prisma.shipment.update({ where: { id: placeholder.id }, data: { labelUrl } });
  } catch (error) {
    console.warn("[shipping] label link failed", error instanceof DelhiveryError ? error.message : error);
    warnings.push("The shipment was created, but the label link couldn't be fetched. Download it from the Delhivery panel.");
  }
  return { mode: "live", awb, labelUrl, warnings };
}
