import "server-only";
import { getEnv } from "@/lib/env";

/**
 * SMS/OTP adapter (RFC §5.6, §6.9, §17.1 item 3).
 *
 * 2Factor is the planned provider but isn't installed yet. Until it is, development
 * prints OTP codes to the server console so phone sign-in can be tested locally. Any
 * other environment refuses to send rather than dropping the OTP silently.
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
