import type { ShipmentStatus } from "@/generated/prisma/client";

// Turns what Delhivery says about a parcel (the tracking API, or a Scan Push) into our own
// vocabulary: one overall status plus a clean timeline of events. Pure, so it can be tested with
// recorded responses. Delhivery's wording varies ("Dispatched" means out for delivery,
// "Pending" usually means a delivery problem), so matching is by meaning, not exact text.
//
// Shape read (Delhivery B2C tracking): { ShipmentData: [{ Shipment: { AWB, Status: { Status,
// StatusType, StatusLocation, StatusDateTime, Instructions }, Scans: [{ ScanDetail: { Scan,
// ScanType, ScannedLocation, ScanDateTime, Instructions } }], PickUpDate, ExpectedDeliveryDate } }] }

export type TrackedEvent = {
  /** Stable per scan, so reading the same scan twice never duplicates it. */
  dedupeKey: string;
  at: Date;
  status: ShipmentStatus;
  /** Short, friendly headline for the timeline. */
  label: string;
  /** Delhivery's own words for this scan. */
  detail: string | null;
  location: string | null;
  rawStatus: string | null;
  scanType: string | null;
};

export type TrackedShipment = {
  awb: string;
  status: ShipmentStatus;
  rawStatus: string | null;
  events: TrackedEvent[]; // oldest first
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  expectedDeliveryAt: Date | null;
  lastLocation: string | null;
  lastEventAt: Date | null;
};

export const STATUS_LABEL: Record<ShipmentStatus, string> = {
  CREATED: "Preparing shipment",
  MANIFESTED: "Shipping label created",
  PICKUP_SCHEDULED: "Pickup scheduled",
  PICKED_UP: "Picked up by the courier",
  IN_TRANSIT: "On its way",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  DELIVERY_ATTEMPTED: "Delivery attempted",
  EXCEPTION: "Needs attention",
  NDR: "Delivery attempted",
  RTO_INITIATED: "Returning to the seller",
  RTO_IN_TRANSIT: "Returning to the seller",
  RTO_DELIVERED: "Returned to the seller",
  CANCELLED: "Cancelled",
  UNKNOWN: "Status unknown",
};

const text = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
};

/** Delhivery sends India time without a zone ("2026-12-14T12:30:00.000"). */
export function parseDelhiveryDate(value: unknown): Date | null {
  const raw = text(value);
  if (!raw) return null;
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(raw);
  const date = new Date(hasZone ? raw : `${raw.replace(" ", "T")}+05:30`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** What one status or scan means. Order matters: the most specific checks come first. */
export function mapStatus(parts: { status?: string | null; type?: string | null; instructions?: string | null }): ShipmentStatus {
  const t = `${parts.status ?? ""} ${parts.instructions ?? ""}`.toLowerCase();
  const type = (parts.type ?? "").toUpperCase();

  if (/cancel/.test(t) && !/rto/.test(t)) return "CANCELLED";
  if (type === "RT" || /\brto\b|return to origin|returned to (shipper|seller|origin)|\bdto\b/.test(t)) {
    if (/initiat|marked/.test(t) && !/delivered/.test(t)) return "RTO_INITIATED";
    if (/delivered|returned to (shipper|seller|origin|warehouse)|received at origin/.test(t)) return "RTO_DELIVERED";
    if (/transit|received|dispatched|arrived|reached/.test(t)) return "RTO_IN_TRANSIT";
    return "RTO_INITIATED";
  }
  if (/out for delivery|out-for-delivery|\bdispatched\b/.test(t) && !/not dispatched/.test(t)) return "OUT_FOR_DELIVERY";
  if (type === "DL" || (/\bdelivered\b/.test(t) && !/undelivered|not delivered|attempt|out for/.test(t))) return "DELIVERED";
  if (
    /(consignee|customer|receiver).*(unavailable|not available|refused|rejected|not responding|shifted)|address.*(incorrect|incomplete|not found|issue)|undelivered|not delivered|delivery attempt|attempted|\bndr\b|\bpending\b/.test(t)
  ) {
    return "DELIVERY_ATTEMPTED";
  }
  if (/not picked|pickup (pending|not done)|awaiting pickup/.test(t)) return "MANIFESTED";
  if (/pickup (scheduled|requested)/.test(t)) return "PICKUP_SCHEDULED";
  if (/picked up|pickup done|shipment picked|pick-up done/.test(t)) return "PICKED_UP";
  if (/manifest|shipment (created|information received)|order placed/.test(t)) return "MANIFESTED";
  return "IN_TRANSIT";
}

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

function toEvent(scan: Record<string, unknown>): TrackedEvent | null {
  const at = parseDelhiveryDate(scan.ScanDateTime ?? scan.StatusDateTime);
  if (!at) return null;
  const rawStatus = text(scan.Scan) ?? text(scan.Status);
  const detail = text(scan.Instructions);
  const location = text(scan.ScannedLocation) ?? text(scan.StatusLocation);
  const scanType = text(scan.ScanType) ?? text(scan.StatusType);
  const status = mapStatus({ status: rawStatus, type: scanType, instructions: detail });
  return {
    dedupeKey: `${at.toISOString()}|${rawStatus ?? ""}|${detail ?? ""}|${location ?? ""}`.slice(0, 250),
    at,
    status,
    label: STATUS_LABEL[status],
    detail,
    location,
    rawStatus,
    scanType,
  };
}

/** One entry of Delhivery's `ShipmentData`. */
export function mapShipment(entry: unknown): TrackedShipment | null {
  const shipment = record(record(entry).Shipment);
  const awb = text(shipment.AWB);
  if (!awb) return null;

  const events = (Array.isArray(shipment.Scans) ? shipment.Scans : [])
    .map((s) => toEvent(record(record(s).ScanDetail)))
    .filter((e): e is TrackedEvent => e !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const current = record(shipment.Status);
  const currentEvent = toEvent({ ...current, ScanDateTime: current.StatusDateTime, Scan: current.Status, ScanType: current.StatusType });
  // Delhivery's overall Status is the authority; the newest scan fills in if it is missing or unreadable.
  const latest = events.at(-1) ?? null;
  const status = currentEvent?.status ?? latest?.status ?? "MANIFESTED";
  if (currentEvent && !events.some((e) => e.dedupeKey === currentEvent.dedupeKey)) events.push(currentEvent);
  events.sort((a, b) => a.at.getTime() - b.at.getTime());

  const pickedUpAt =
    parseDelhiveryDate(shipment.PickUpDate) ??
    events.find((e) => ["PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"].includes(e.status))?.at ??
    null;
  const deliveredAt = status === "DELIVERED" ? (events.findLast((e) => e.status === "DELIVERED")?.at ?? parseDelhiveryDate(current.StatusDateTime)) : null;
  const newest = events.at(-1) ?? null;

  return {
    awb,
    status,
    rawStatus: text(current.Status),
    events,
    pickedUpAt,
    deliveredAt,
    expectedDeliveryAt: parseDelhiveryDate(shipment.ExpectedDeliveryDate ?? shipment.PromisedDeliveryDate ?? shipment.expected_delivery_date),
    lastLocation: newest?.location ?? text(current.StatusLocation),
    lastEventAt: newest?.at ?? null,
  };
}

/** Delhivery's whole tracking response → one TrackedShipment per parcel found. */
export function mapTracking(raw: unknown): TrackedShipment[] {
  const data = record(raw).ShipmentData;
  return (Array.isArray(data) ? data : []).map(mapShipment).filter((s): s is TrackedShipment => s !== null);
}

/** Statuses after which nothing more is expected. */
export const FINISHED: ShipmentStatus[] = ["DELIVERED", "RTO_DELIVERED", "CANCELLED"];
