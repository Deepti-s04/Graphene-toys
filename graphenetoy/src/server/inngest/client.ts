import { Inngest } from "inngest";

/**
 * Inngest client: background functions and scheduled jobs (RFC §5.5).
 * Used instead of BullMQ because Vercel Functions can't host long-lived workers.
 *
 * Keys come from INNGEST_EVENT_KEY / INNGEST_SIGNING_KEY outside development. Locally,
 * run `npm run inngest:dev` (Inngest Dev Server); no keys needed.
 *
 * Every function must be idempotent: a retry must never duplicate a shipment,
 * notification, invoice or stock movement (RFC §5.5, §10).
 */
export const inngest = new Inngest({
  id: "graphenetoy",
  // Inngest v4 no longer guesses dev mode from NODE_ENV: without this, local runs act as
  // "cloud", demand signing keys (HTTP 500 on /api/inngest) and send events to Inngest Cloud.
  // Development talks to the local dev server; every other environment uses the cloud keys.
  isDev: process.env.NODE_ENV === "development",
});
