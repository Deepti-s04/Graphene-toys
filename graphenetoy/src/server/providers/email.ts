import "server-only";
import { Resend } from "resend";
import { getEnv } from "@/lib/env";

/**
 * Transactional email adapter: Resend (RFC §5.6, §6.9).
 *
 * Provider-specific code stays in this file. Callers pass a provider-neutral
 * `EmailMessage` and get back the provider's message id. Use
 * `sendEmailNotification()` in `src/server/services/notifications.ts` instead of calling
 * this directly, so every send is also recorded in the `Notification` table.
 *
 * Configuration:
 * - `RESEND_API_KEY` set → emails go through Resend.
 * - Development without a key → the email is printed to the server console instead.
 * - Any other environment without a key → throws, so emails are never dropped silently.
 */

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  /** Plain-text version for clients that don't render HTML, and for spam scoring. */
  text: string;
  replyTo?: string;
  /** Resend tags for filtering in its dashboard, e.g. { name: "template", value: "reset-password" }. */
  tags?: { name: string; value: string }[];
  /** Same key within 24h = same email; Resend drops the duplicate. */
  idempotencyKey?: string;
};

export type SentEmail = { provider: "resend" | "console"; providerMessageId: string | null };

/** Resend's shared test sender: only delivers to the Resend account owner's address. */
const DEV_FALLBACK_FROM = "Graphene Toys <onboarding@resend.dev>";

let client: Resend | undefined;

export async function sendEmail(message: EmailMessage): Promise<SentEmail> {
  const env = getEnv();
  const isDev = env.NODE_ENV === "development";

  if (!env.RESEND_API_KEY) {
    if (isDev) {
      console.info(
        `\n[email:console] RESEND_API_KEY is not set, so this email was not sent.\n` +
          `[email:console] To: ${message.to}\n[email:console] Subject: ${message.subject}\n${message.text}\n`,
      );
      return { provider: "console", providerMessageId: null };
    }
    throw new Error("RESEND_API_KEY is not set. Email cannot be sent.");
  }

  const from = env.EMAIL_FROM ?? (isDev ? DEV_FALLBACK_FROM : undefined);
  if (!from) {
    throw new Error("EMAIL_FROM is not set. Use a sender on a domain verified in Resend.");
  }

  client ??= new Resend(env.RESEND_API_KEY);
  const { data, error } = await client.emails.send(
    {
      from,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
      replyTo: message.replyTo ?? env.EMAIL_REPLY_TO,
      tags: message.tags,
    },
    message.idempotencyKey ? { idempotencyKey: message.idempotencyKey } : undefined,
  );

  if (error) {
    // Resend error names are stable codes (e.g. "validation_error"); safe to store and log.
    throw new EmailProviderError(error.name, error.message);
  }
  return { provider: "resend", providerMessageId: data?.id ?? null };
}

export class EmailProviderError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(`Resend rejected the email (${code}): ${message}`);
    this.name = "EmailProviderError";
  }
}
