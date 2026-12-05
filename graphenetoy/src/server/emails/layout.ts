import "server-only";
import { getEnv } from "@/lib/env";

/**
 * Shared email shell in the "Playful Precision" palette (graphenetoy_design_system.md).
 *
 * Email clients ignore most CSS, so this is table-based with inline styles. Web fonts
 * load in few clients; Instrument Sans is listed first and system sans fonts follow.
 */

export const emailColors = {
  page: "#FFFBF2",
  card: "#FFFFFF",
  hairline: "#E5D7BC",
  ink: "#0A2540",
  muted: "#3D4F63",
  primary: "#005DA8",
  onPrimary: "#FFFFFF",
} as const;

const FONT = "'Instrument Sans', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const DISPLAY = "'Wix Madefor Display', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** Escapes user-supplied text (names, emails) before it goes into HTML. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Public URL of an app path. Uses BETTER_AUTH_URL as the canonical site origin. */
export function siteUrl(path = "/"): string {
  return new URL(path, getEnv().BETTER_AUTH_URL).toString();
}

type LayoutInput = {
  /** Shown in the inbox list next to the subject; not visible in the body. */
  preheader: string;
  heading: string;
  /** Pre-escaped HTML paragraphs. */
  bodyHtml: string;
  action?: { label: string; url: string };
  /** Small print under the button, pre-escaped HTML. */
  footnoteHtml?: string;
};

export function renderLayout({ preheader, heading, bodyHtml, action, footnoteHtml }: LayoutInput): string {
  const c = emailColors;
  // Email clients can't load images from localhost, so the logo only appears on a public https origin.
  const origin = getEnv().BETTER_AUTH_URL;
  const logo = origin.startsWith("https://")
    ? `<img src="${siteUrl("/brand/logo.png")}" width="72" height="69" alt="Graphene Toys" style="display:block;margin:0 auto;border:0;">`
    : `<span style="font-family:${DISPLAY};font-size:20px;font-weight:700;color:${c.ink};">Graphene Toys</span>`;

  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px;">
        <tr><td style="border-radius:12px;background:${c.primary};">
          <a href="${escapeHtml(action.url)}" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:600;color:${c.onPrimary};text-decoration:none;border-radius:12px;">${escapeHtml(action.label)}</a>
        </td></tr>
      </table>
      <p style="margin:16px 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${c.muted};">
        Button not working? Copy this link into your browser:<br>
        <a href="${escapeHtml(action.url)}" style="color:${c.primary};word-break:break-all;">${escapeHtml(action.url)}</a>
      </p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${c.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.page};">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
      <tr><td align="center" style="padding-bottom:24px;">${logo}</td></tr>
      <tr><td style="background:${c.card};border:1px solid ${c.hairline};border-radius:16px;padding:32px;">
        <h1 style="margin:0 0 12px;font-family:${DISPLAY};font-size:24px;line-height:30px;font-weight:600;color:${c.ink};">${escapeHtml(heading)}</h1>
        <div style="font-family:${FONT};font-size:16px;line-height:24px;color:${c.ink};">${bodyHtml}</div>
        ${button}
        ${footnoteHtml ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${c.hairline};font-family:${FONT};font-size:13px;line-height:20px;color:${c.muted};">${footnoteHtml}</p>` : ""}
      </td></tr>
      <tr><td align="center" style="padding-top:24px;font-family:${FONT};font-size:12px;line-height:18px;color:${c.muted};">
        Graphene Toys · Toys for curious hands<br>
        <a href="${siteUrl("/privacy")}" style="color:${c.muted};">Privacy policy</a>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
