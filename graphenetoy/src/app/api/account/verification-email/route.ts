import { z } from "zod";
import { handle, ok } from "@/server/api/respond";
import { parseJson } from "@/server/api/validate";
import { clientIp, enforceRateLimit } from "@/server/rate-limit";
import { sendVerificationEmailForCredentials } from "@/server/services/email-verification";

const bodySchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});

/**
 * POST /api/account/verification-email: send a fresh verification link and report
 * whether it was actually sent. Requires the account's email and password.
 *
 * 200 { status: "sent", expiresInHours } | { status: "already_verified" }
 * 401 INVALID_CREDENTIALS · 429 RATE_LIMITED · 503 EMAIL_NOT_SENT · 400 VALIDATION_ERROR
 */
export const POST = handle(async (request) => {
  await enforceRateLimit("auth.verification-email.ip", clientIp(request));
  const body = await parseJson(bodySchema, request);
  return ok(await sendVerificationEmailForCredentials(body));
});
