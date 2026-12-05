import "server-only";
import { prisma } from "@/lib/prisma";
import { EmailProviderError, sendEmail } from "@/server/providers/email";
import type { EmailTemplateKey, RenderedEmail } from "@/server/emails/templates";

/**
 * Sends a transactional email and records it in `Notification` (RFC §6.9): channel,
 * template, masked recipient, status and provider message id. Never the body or the
 * links inside it.
 *
 * Rules this follows:
 * - The provider call never runs inside a DB transaction (RFC §7.4, rule 6).
 * - Recording is best-effort: if the DB write fails, the email still goes out.
 * - Provider failures are recorded as FAILED, then rethrown for the caller to log.
 *
 * Order/shipping emails should later be triggered from Inngest (`notification.send`)
 * so they retry; they can call this same function from the Inngest step.
 */

type SendEmailNotificationInput = {
  templateKey: EmailTemplateKey;
  to: string;
  email: RenderedEmail;
  userId?: string;
  orderId?: string;
  /** Pass for retried jobs so the same message isn't delivered twice. */
  idempotencyKey?: string;
};

export async function sendEmailNotification(input: SendEmailNotificationInput): Promise<void> {
  const notificationId = await recordQueued(input);

  try {
    const sent = await sendEmail({
      to: input.to,
      subject: input.email.subject,
      html: input.email.html,
      text: input.email.text,
      tags: [{ name: "template", value: input.templateKey.replace(/[^a-zA-Z0-9_-]/g, "_") }],
      idempotencyKey: input.idempotencyKey,
    });
    await recordUpdate(notificationId, {
      provider: sent.provider,
      providerMessageId: sent.providerMessageId,
      // "console" means development without an API key: nothing was delivered.
      status: sent.provider === "console" ? "SUPPRESSED" : "SENT",
      sentAt: sent.provider === "console" ? null : new Date(),
    });
  } catch (error) {
    await recordUpdate(notificationId, {
      status: "FAILED",
      lastErrorCode: error instanceof EmailProviderError ? error.code : "unexpected_error",
    });
    throw error;
  }
}

/** "maya.sharma@gmail.com" → "ma***@gmail.com". Enough for support lookups, not a full address. */
export function maskEmail(address: string): string {
  const [local = "", domain = ""] = address.split("@");
  return `${local.slice(0, 2)}***@${domain}`;
}

async function recordQueued(input: SendEmailNotificationInput): Promise<string | null> {
  try {
    const row = await prisma.notification.create({
      data: {
        channel: "EMAIL",
        templateKey: input.templateKey,
        recipientMasked: maskEmail(input.to),
        provider: "resend",
        status: "SENDING",
        attemptCount: 1,
        userId: input.userId,
        orderId: input.orderId,
      },
      select: { id: true },
    });
    return row.id;
  } catch (error) {
    console.error("[notifications] Could not record email before sending", error);
    return null;
  }
}

async function recordUpdate(
  id: string | null,
  data: {
    status: "SENT" | "FAILED" | "SUPPRESSED";
    provider?: string;
    providerMessageId?: string | null;
    sentAt?: Date | null;
    lastErrorCode?: string;
  },
): Promise<void> {
  if (!id) return;
  try {
    await prisma.notification.update({ where: { id }, data });
  } catch (error) {
    console.error("[notifications] Could not update email record", error);
  }
}
