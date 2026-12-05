import type { InngestFunction } from "inngest";

import { releaseExpiredReservations } from "@/modules/checkout/service";

import { inngest } from "./client";

/**
 * All Inngest functions, registered with the serve endpoint at /api/inngest.
 *
 * Planned (RFC §5.5), added as their domain modules are built:
 *   notification.send, invoice.generate, shipping.create, shipping.reconcile,
 *   payment.reconcile, outbox.dispatch
 */

/** Gives back stock held by unpaid orders once their hold expires (RFC §9.3). Idempotent. */
const expireReservations = inngest.createFunction(
  { id: "inventory-reservation-expire", triggers: { cron: "*/5 * * * *" } },
  async ({ step }) => {
    const released = await step.run("release-expired", () => releaseExpiredReservations({ limit: 200 }));
    return { released };
  },
);

export const functions: InngestFunction.Any[] = [expireReservations];
