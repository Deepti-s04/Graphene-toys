import { after } from "next/server";

import { applyPushPayload } from "@/modules/shipping/tracking";
import { verifyScanPushRequest } from "@/server/providers/delhivery";

// POST /api/webhooks/delhivery: Delhivery's Scan Push (a status update for one parcel). Delhivery
// doesn't sign these, so the call must carry the shared secret header we gave them
// (DELHIVERY_WEBHOOK_HEADER_NAME / _VALUE). We answer at once and process after the response;
// the 15-minute tracking job re-reads Delhivery anyway, so a missed push only costs time.

export async function POST(request: Request) {
  let authorised = false;
  try {
    authorised = verifyScanPushRequest(request.headers);
  } catch {
    return new Response(null, { status: 503 }); // header name/value not configured
  }
  if (!authorised) return new Response(null, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  after(async () => {
    try {
      await applyPushPayload(body);
    } catch (error) {
      console.error("[delhivery-webhook] processing failed", error instanceof Error ? error.message : error);
    }
  });
  return Response.json({ ok: true });
}
