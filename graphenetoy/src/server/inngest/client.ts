import { Inngest } from "inngest";

/**
 * Inngest client: background functions and scheduled jobs (RFC §5.5).
 * Used instead of BullMQ because Vercel Functions can't host long-lived workers.
 *
 * Keys come from INNGEST_EVENT_KEY / INNGEST_SIGNING_KEY in production. Locally,
 * run `npm run inngest:dev` (Inngest Dev Server); no keys needed.
 *
 * Every function must be idempotent: a retry must never duplicate a shipment,
 * notification, invoice or stock movement (RFC §5.5, §10).
 */
export const inngest = new Inngest({ id: "graphenetoy" });
