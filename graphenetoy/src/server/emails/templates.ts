import "server-only";
import { escapeHtml, renderLayout } from "./layout";

/**
 * Email templates. Each returns subject + HTML + plain text, and is registered under a
 * stable `templateKey` that is stored on the `Notification` row.
 *
 * To add an email (e.g. order confirmation): write a function here returning
 * `RenderedEmail`, add its key to `EmailTemplateKey`, then send it with
 * `sendEmailNotification()`. Copy follows the design system's voice: warm, clear,
 * parent-helpful, sentence case.
 */

export type RenderedEmail = { subject: string; html: string; text: string };

export type EmailTemplateKey = "auth.verify-email" | "auth.reset-password";

/** Link lifetimes; must match the expiries configured in src/lib/auth.ts. */
export const RESET_PASSWORD_LINK_HOURS = 1;
export const VERIFY_EMAIL_LINK_HOURS = 24;

function greeting(name: string | null | undefined) {
  const first = name?.trim().split(/\s+/)[0];
  return first ? `Hi ${first},` : "Hi there,";
}

export function verifyEmailTemplate(input: { name?: string | null; url: string }): RenderedEmail {
  const hello = greeting(input.name);
  return {
    subject: "Confirm your email for Graphene Toys",
    html: renderLayout({
      preheader: "One tap to finish setting up your Graphene Toys account.",
      heading: "Confirm your email",
      bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(hello)}</p>
        <p style="margin:0;">Thanks for joining Graphene Toys. Confirm your email address to finish setting up your account and start saving favourites.</p>`,
      action: { label: "Confirm email", url: input.url },
      footnoteHtml: `This link works for ${VERIFY_EMAIL_LINK_HOURS} hours. If you didn't create an account, you can ignore this email.`,
    }),
    text: [
      hello,
      "",
      "Thanks for joining Graphene Toys. Confirm your email address to finish setting up your account:",
      input.url,
      "",
      `This link works for ${VERIFY_EMAIL_LINK_HOURS} hours. If you didn't create an account, you can ignore this email.`,
    ].join("\n"),
  };
}

export function resetPasswordTemplate(input: { name?: string | null; url: string }): RenderedEmail {
  const hello = greeting(input.name);
  return {
    subject: "Reset your Graphene Toys password",
    html: renderLayout({
      preheader: "Choose a new password for your Graphene Toys account.",
      heading: "Reset your password",
      bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(hello)}</p>
        <p style="margin:0;">We got a request to reset the password for your Graphene Toys account. Choose a new one with the button below.</p>`,
      action: { label: "Choose a new password", url: input.url },
      footnoteHtml: `This link works for ${RESET_PASSWORD_LINK_HOURS} hour and can be used once. If you didn't ask to reset your password, you can ignore this email; your password won't change.`,
    }),
    text: [
      hello,
      "",
      "We got a request to reset the password for your Graphene Toys account. Choose a new one here:",
      input.url,
      "",
      `This link works for ${RESET_PASSWORD_LINK_HOURS} hour and can be used once. If you didn't ask to reset your password, you can ignore this email; your password won't change.`,
    ].join("\n"),
  };
}
