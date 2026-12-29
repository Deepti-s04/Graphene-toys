import "server-only";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { requireEnv } from "@/lib/env";

/**
 * Delhivery B2C adapter (RFC §6.7, §8.2, §9.4). B2C APIs only, not B2B/LR.
 *
 * There is no official Node SDK, so this is a small fetch client. The endpoint paths
 * below are Delhivery's documented public B2C paths; confirm them, plus request fields,
 * against your account's authenticated Client Developer Portal before going live (RFC §8.2).
 *
 * Implemented now: pincode serviceability, tracking (reconciliation) and Scan Push
 * webhook authentication. Manifestation, labels, pickup requests and NDR actions come
 * in milestone M4, once the shipment tables exist.
 *
 * Never call this while a database transaction is open (RFC §11.3).
 */

const ENDPOINTS = {
  serviceability: "/c/api/pin-codes/json/",
  tracking: "/api/v1/packages/json/",
  createShipment: "/api/cmu/create.json",
  packingSlip: "/api/p/packing_slip",
  pickup: "/fm/request/new/",
} as const;

/** Delhivery B2C FAQ limit: up to 50 AWBs per tracking request (RFC §8.2). */
export const MAX_AWBS_PER_TRACKING_REQUEST = 50;

const REQUEST_TIMEOUT_MS = 10_000;

export class DelhiveryError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /**
     * True when Delhivery answered and clearly refused (an HTTP 4xx, or a "not created" reply), so
     * nothing was booked. False for anything unclear (a 5xx): Delhivery may have booked it anyway.
     */
    readonly definite = false,
  ) {
    super(message);
    this.name = "DelhiveryError";
  }
}

async function delhiveryGet(path: string, query: Record<string, string>): Promise<unknown> {
  const { DELHIVERY_API_TOKEN, DELHIVERY_BASE_URL } = requireEnv(
    "DELHIVERY_API_TOKEN",
    "DELHIVERY_BASE_URL",
  );

  const url = new URL(path, DELHIVERY_BASE_URL);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);

  const response = await fetch(url, {
    headers: {
      Authorization: `Token ${DELHIVERY_API_TOKEN}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    // Don't include the response body: it may echo customer data.
    throw new DelhiveryError(`Delhivery request failed: ${response.status}`, response.status);
  }
  return response.json();
}

// --- Serviceability ----------------------------------------------------------

const pincodeSchema = z.string().regex(/^[1-9][0-9]{5}$/, "Invalid Indian PIN code");

const serviceabilityResponse = z.object({
  delivery_codes: z.array(z.object({ postal_code: z.looseObject({}) })),
});

/**
 * Checks whether Delhivery delivers to a PIN code. Run server-side for every
 * shipment; never infer from a previous order (RFC §8.2).
 * Returns the raw postal-code record so callers can read COD/prepaid flags once the
 * account's response fields are confirmed.
 */
export async function checkPincodeServiceability(pincode: string) {
  const pin = pincodeSchema.parse(pincode);
  const data = serviceabilityResponse.parse(
    await delhiveryGet(ENDPOINTS.serviceability, { filter_codes: pin }),
  );
  const record = data.delivery_codes[0]?.postal_code;
  return { pincode: pin, serviceable: record !== undefined, raw: record ?? null };
}

// --- Create shipment and label ---------------------------------------------------

const createShipmentResponse = z.looseObject({
  success: z.boolean().optional(),
  rmk: z.string().optional(),
  packages: z
    .array(z.looseObject({ status: z.string().optional(), waybill: z.string().optional(), remarks: z.union([z.string(), z.array(z.string())]).optional() }))
    .optional(),
});

/**
 * Creates one shipment (Delhivery calls it "manifesting") and returns its AWB. The body is
 * form-encoded `format=json&data=<json>`. Never call inside a database transaction.
 * The request body contains customer details: don't log it.
 */
export async function createShipment(request: unknown): Promise<{ awb: string }> {
  const { DELHIVERY_API_TOKEN, DELHIVERY_BASE_URL } = requireEnv("DELHIVERY_API_TOKEN", "DELHIVERY_BASE_URL");
  const response = await fetch(new URL(ENDPOINTS.createShipment, DELHIVERY_BASE_URL), {
    method: "POST",
    headers: {
      Authorization: `Token ${DELHIVERY_API_TOKEN}`,
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ format: "json", data: JSON.stringify(request) }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS * 2),
    cache: "no-store",
  });
  if (!response.ok) {
    // A 4xx (except a request timeout) is a clear refusal. A 5xx may have been processed anyway.
    const refused = response.status >= 400 && response.status < 500 && response.status !== 408;
    throw new DelhiveryError(`Delhivery rejected the shipment: ${response.status}`, response.status, refused);
  }

  const parsed = createShipmentResponse.parse(await response.json());
  const pkg = parsed.packages?.[0];
  if (!parsed.success || !pkg?.waybill) {
    // Only Delhivery's own message, never the request we sent.
    const reason = Array.isArray(pkg?.remarks) ? pkg.remarks.join(" ") : (pkg?.remarks ?? parsed.rmk ?? "No reason given.");
    throw new DelhiveryError(`Delhivery didn't create the shipment: ${reason}`.slice(0, 300), undefined, true);
  }
  return { awb: pkg.waybill };
}

/**
 * Looks a parcel up by our own reference (the order number we sent when booking). Used to find out
 * whether a booking whose answer we never saw (a timeout, a 5xx) actually went through, so the same
 * order is never booked twice. Returns the AWB, null when Delhivery has no such parcel, and throws
 * when the answer can't be understood (the caller must then NOT assume it wasn't booked).
 */
export async function findAwbByReference(reference: string): Promise<string | null> {
  const data = (await delhiveryGet(ENDPOINTS.tracking, { ref_ids: reference })) as {
    ShipmentData?: { Shipment?: { AWB?: string } }[];
  } | null;
  if (!data || typeof data !== "object" || !Array.isArray(data.ShipmentData)) {
    throw new DelhiveryError("Delhivery's lookup reply wasn't understood.");
  }
  const awb = data.ShipmentData[0]?.Shipment?.AWB;
  return awb ? String(awb) : null;
}

/** The printable label's download link for an AWB, or null if Delhivery doesn't return one. */
export async function fetchLabelLink(awb: string): Promise<string | null> {
  const data = (await delhiveryGet(ENDPOINTS.packingSlip, { wbns: awb, pdf: "true" })) as { packages?: { pdf_download_link?: string }[] };
  return data?.packages?.[0]?.pdf_download_link ?? null;
}

// --- Pickup request --------------------------------------------------------------

export type PickupRequestInput = {
  /** YYYY-MM-DD, India date. */
  date: string;
  /** HH:MM:SS, India time. */
  time: string;
  pickupLocationName: string;
  packageCount: number;
};

/** The body sent to Delhivery's pickup request API. Shown in the dry run too. */
export function pickupRequestBody(input: PickupRequestInput) {
  return {
    pickup_time: input.time,
    pickup_date: input.date,
    pickup_location: input.pickupLocationName,
    expected_package_count: input.packageCount,
  };
}

/** Asks Delhivery to send a courier to the warehouse. Returns Delhivery's pickup id when it gives one. */
export async function requestPickup(input: PickupRequestInput): Promise<{ pickupId: string | null }> {
  const { DELHIVERY_API_TOKEN, DELHIVERY_BASE_URL } = requireEnv("DELHIVERY_API_TOKEN", "DELHIVERY_BASE_URL");
  const response = await fetch(new URL(ENDPOINTS.pickup, DELHIVERY_BASE_URL), {
    method: "POST",
    headers: { Authorization: `Token ${DELHIVERY_API_TOKEN}`, Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(pickupRequestBody(input)),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS * 2),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as { pickup_id?: string | number; message?: string; error?: string; detail?: string; pickup_location?: string };
  if (!response.ok) {
    throw new DelhiveryError(`Delhivery didn't schedule the pickup: ${body.message ?? body.error ?? body.detail ?? body.pickup_location ?? response.status}`.slice(0, 300), response.status);
  }
  return { pickupId: body.pickup_id != null ? String(body.pickup_id) : null };
}

// --- Tracking ----------------------------------------------------------------

/**
 * Fetches tracking for up to 50 AWBs; used by scheduled reconciliation because a
 * missed Scan Push may not be replayable (RFC §6.7, §9.4). Callers must throttle to
 * the provider limit (750 requests / 5 minutes per the B2C FAQ).
 */
export async function trackShipments(awbs: string[]): Promise<unknown> {
  if (awbs.length === 0) return null;
  if (awbs.length > MAX_AWBS_PER_TRACKING_REQUEST) {
    throw new Error(`trackShipments accepts at most ${MAX_AWBS_PER_TRACKING_REQUEST} AWBs`);
  }
  return delhiveryGet(ENDPOINTS.tracking, { waybill: awbs.join(",") });
}

// --- Scan Push webhook ---------------------------------------------------------

/**
 * Checks the shared header Delhivery was configured to send with Scan Push.
 * Delhivery does not sign Scan Push with HMAC; confirm the exact header with the
 * account team (RFC §4.3). Fails closed when no header is configured.
 */
export function verifyScanPushRequest(headers: Headers): boolean {
  const { DELHIVERY_WEBHOOK_HEADER_NAME, DELHIVERY_WEBHOOK_HEADER_VALUE } = requireEnv(
    "DELHIVERY_WEBHOOK_HEADER_NAME",
    "DELHIVERY_WEBHOOK_HEADER_VALUE",
  );
  const received = headers.get(DELHIVERY_WEBHOOK_HEADER_NAME);
  if (!received) return false;

  const expected = Buffer.from(DELHIVERY_WEBHOOK_HEADER_VALUE, "utf8");
  const actual = Buffer.from(received, "utf8");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// The Scan Push payload schema is added in M4 with the webhook route, once the exact
// payload is confirmed in the Client Developer Portal. Fields to store (RFC §9.4):
// AWB, ReferenceNo, NSLCode, ScanType, Status, StatusDateTime, StatusLocation,
// Instructions, PickUpDate.
