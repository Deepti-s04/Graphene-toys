import "server-only";
import { getEnv } from "@/lib/env";

/**
 * SMS/OTP adapter (RFC §5.6, §6.9, §17.1 item 3).
 *
 * `sendOtpSms` delivers sign-in OTPs through 2Factor.in. `sendSms` (free-text order SMS) is
 * still unwired: it needs DLT-approved templates. Without a 2Factor key, development prints
 * codes to the server console; any other environment refuses to send rather than dropping
 * the OTP silently.
 */

export type SmsMessage = {
  to: string;
  text: string;
};

export async function sendSms(message: SmsMessage): Promise<void> {
  if (getEnv().NODE_ENV === "development") {
    console.info(`\n[sms:dev] To: ${message.to}\n${message.text}\n`);
    return;
  }

  throw new Error(
    "SMS provider is not configured. Install and wire up 2Factor in src/server/providers/sms.ts.",
  );
}

export class SmsError extends Error {}

/**
 * Sends a phone sign-in OTP through 2Factor.in's "custom OTP" route. Better Auth generates and
 * verifies the code itself; 2Factor only delivers the value we pass, so never use its auto-generate
 * or verify endpoints here. Without TWOFACTOR_API_KEY, development prints the code to the console
 * and every other environment refuses to send.
 */
export async function sendOtpSms({ to, code }: { to: string; code: string }): Promise<void> {
  const env = getEnv();
  const key = env.TWOFACTOR_API_KEY;

  if (!key) {
    if (env.NODE_ENV === "development") {
      console.info(`\n[sms:dev] To: ${to}\nYour GrapheneToy verification code is ${code}\n`);
      return;
    }
    throw new SmsError("TWOFACTOR_API_KEY is not set; cannot send OTP.");
  }

  // 2Factor delivers to Indian mobiles only: accept +91XXXXXXXXXX / 91XXXXXXXXXX / XXXXXXXXXX.
  const digits = to.replace(/\D/g, "");
  const national = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(national)) {
    throw new SmsError("OTP sign-in supports Indian mobile numbers only.");
  }

  const template = env.TWOFACTOR_OTP_TEMPLATE;
  const path = [key, "SMS", `91${national}`, code, ...(template ? [template] : [])]
    .map(encodeURIComponent)
    .join("/");

  let body: { Status?: string; Details?: string };
  try {
    const res = await fetch(`https://2factor.in/API/V1/${path}`, {
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    body = await res.json();
  } catch {
    // Deliberately no URL in the message: it contains the API key.
    throw new SmsError("Could not reach 2Factor to send the OTP.");
  }

  if (env.NODE_ENV === "development") {
    console.info(`[sms:2factor] to +91${national} template ${template ?? "(default)"} -> ${JSON.stringify(body)}`);
  }

  if (body.Status !== "Success") {
    throw new SmsError(`2Factor rejected the OTP request: ${body.Details ?? "unknown error"}`);
  }
}
