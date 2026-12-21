import "server-only";

import { prisma } from "@/lib/prisma";
import { createShipmentForOrder, isAutoCreate, isDryRun } from "@/modules/shipping/service";
import { AppError } from "@/server/api/errors";

/**
 * Runs from the order-confirmed Inngest function (src/server/inngest/functions.ts): books the
 * parcel with Delhivery as soon as an order is confirmed. In dry-run mode (the default) it only
 * builds and checks the request. Outcomes:
 *  - created / dry_run: done;
 *  - skipped: auto-create is off, or the order already has a shipment (a retried event);
 *  - needs_attention: a problem retrying won't fix (bad address, PIN code not served). It is
 *    written to the order's history for an admin, and the event is not retried;
 *  - a temporary failure (Delhivery down) throws, so Inngest retries it.
 */
/** Our own wording for "this order already has (or is getting) a shipment": a retried event, not a problem. */
export const HAS_SHIPMENT_MESSAGE = /already has a shipment|being created/i;

export type AutoShipmentOutcome =
  | { status: "created"; awb: string }
  | { status: "dry_run" }
  | { status: "skipped"; reason: string }
  | { status: "needs_attention"; reason: string };

export async function autoCreateShipment(orderId: string): Promise<AutoShipmentOutcome> {
  if (!isAutoCreate()) return { status: "skipped", reason: "auto_create_off" };
  try {
    const result = await createShipmentForOrder(orderId, null);
    return result.mode === "live" ? { status: "created", awb: result.awb } : { status: "dry_run" };
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    if (error.code === "SERVICE_UNAVAILABLE") throw error; // temporary: let Inngest retry
    if (error.code === "CONFLICT" && HAS_SHIPMENT_MESSAGE.test(error.message)) {
      return { status: "skipped", reason: "has_shipment" };
    }
    // Something an admin has to fix. No customer details in the message, only the reason.
    await prisma.auditLog.create({
      data: {
        action: "shipment.auto_failed",
        targetType: "Order",
        targetId: orderId,
        reason: error.message.slice(0, 300),
        metadata: { dryRun: isDryRun() },
      },
    });
    return { status: "needs_attention", reason: error.message };
  }
}
