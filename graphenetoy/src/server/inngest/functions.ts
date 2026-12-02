import type { InngestFunction } from "inngest";

/**
 * All Inngest functions, registered with the serve endpoint at /api/inngest.
 *
 * Planned (RFC §5.5), added as their domain modules are built:
 *   notification.send, invoice.generate, inventory.reservation.expire,
 *   shipping.create, shipping.reconcile, payment.reconcile, outbox.dispatch
 */
export const functions: InngestFunction.Any[] = [];
