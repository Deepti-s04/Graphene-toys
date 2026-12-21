import "server-only";

import { getEnv } from "@/lib/env";

/**
 * WhatsApp adapter (Meta WhatsApp Business Cloud API) for shipment updates.
 *
 * Off by default (WHATSAPP_ENABLED). Switching it on needs, from the client: a WhatsApp Business
 * account, a phone number ID and access token, and each message template below approved by
 * Meta under exactly these names (category "utility", language en). Customers must also have
 * agreed to WhatsApp messages: today the delivery phone on the order is used, so collect an
 * opt-in at checkout before enabling it. In development with it off, the message is only logged.
 */

export type WhatsAppTemplateName = "order_shipped" | "order_out_for_delivery" | "order_delivered" | "order_delivery_attempt";

export type WhatsAppMessage = {
  /** 10-digit Indian mobile number. */
  to: string;
  template: WhatsAppTemplateName;
  /** Values for {{1}}, {{2}}… in the approved template body. */
  params: string[];
};

export class WhatsAppError extends Error {}

export function isWhatsAppEnabled(): boolean {
  return getEnv().WHATSAPP_ENABLED?.trim().toLowerCase() === "true";
}

export async function sendWhatsApp(message: WhatsAppMessage): Promise<{ provider: "whatsapp" | "console"; providerMessageId: string | null }> {
  const env = getEnv();
  const to = `91${message.to.replace(/\D/g, "").slice(-10)}`;
  if (!isWhatsAppEnabled()) {
    if (env.NODE_ENV === "development") console.info(`[whatsapp:dev] to +${to} template ${message.template} params ${JSON.stringify(message.params)}`);
    return { provider: "console", providerMessageId: null };
  }
  if (!env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_ACCESS_TOKEN) {
    throw new WhatsAppError("WhatsApp is switched on but WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN is missing.");
  }
  const response = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: message.template,
        language: { code: "en" },
        components: [{ type: "body", parameters: message.params.map((text) => ({ type: "text", text })) }],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await response.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string } };
  if (!response.ok) throw new WhatsAppError(`WhatsApp refused the message: ${body.error?.message ?? response.status}`.slice(0, 300));
  return { provider: "whatsapp", providerMessageId: body.messages?.[0]?.id ?? null };
}
