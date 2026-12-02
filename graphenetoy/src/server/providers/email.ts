import "server-only";
import { getEnv } from "@/lib/env";

/**
 * Transactional email adapter (RFC §5.6, §6.9).
 *
 * Resend is the planned provider but isn't installed yet. Until it is, development
 * prints auth emails (verification / password reset links) to the server console so
 * sign-up can be tested locally. Any other environment refuses to send rather than
 * dropping the email silently.
 */

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export async function sendEmail(message: EmailMessage): Promise<void> {
  if (getEnv().NODE_ENV === "development") {
    console.info(
      `\n[email:dev] To: ${message.to}\n[email:dev] Subject: ${message.subject}\n${message.text}\n`,
    );
    return;
  }

  throw new Error(
    "Email provider is not configured. Install and wire up Resend in src/server/providers/email.ts.",
  );
}
