import "server-only";
import { formatInr } from "@/lib/money";
import { SUPPORT_EMAIL } from "@/lib/site";
import { emailColors, escapeHtml, renderLayout } from "./layout";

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

export type EmailTemplateKey =
  | "auth.verify-email"
  | "auth.reset-password"
  | "order.confirmed"
  | "shipment.shipped"
  | "shipment.out_for_delivery"
  | "shipment.delivered"
  | "shipment.attempt_failed";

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

export type OrderEmailData = {
  orderNumber: string;
  name: string | null | undefined;
  items: { name: string; variant: string | null; quantity: number; lineTotalPaise: number }[];
  subtotalPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  /** Coupon discount taken off the items. */
  discountPaise: number;
  /** COD: the part already paid online. */
  advancePaise: number;
  /** Gift pack price and what is in it (empty when the order isn't a gift). */
  giftPackPaise: number;
  giftPackItems: string[];
  totalPaise: number;
  /** COD: the shopper pays on delivery. Online: already paid. */
  paymentMethod: "COD" | "ONLINE";
  /** "UPI", "Card", "Net banking"… when known. */
  paidWith: string | null;
  address: { fullName: string; phone: string; lines: string[] };
  /** Page where the signed-in shopper can see the order. */
  orderUrl: string;
};

/** Order confirmation: what was ordered, what it cost, where it's going, how it's paid. */
export function orderConfirmedTemplate(order: OrderEmailData): RenderedEmail {
  const c = emailColors;
  const hello = greeting(order.name);
  const cell = `font-family:'Instrument Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:22px;color:${c.ink};`;
  const muted = `color:${c.muted};font-size:13px;`;

  const payLine =
    order.paymentMethod === "COD"
      ? order.advancePaise > 0
        ? `Cash on Delivery. You paid ${formatInr(order.advancePaise)} online. Please keep ${formatInr(order.totalPaise - order.advancePaise)} ready when your toys arrive.`
        : `Cash on Delivery. Please keep ${formatInr(order.totalPaise)} ready when your toys arrive.`
      : `Paid online${order.paidWith ? ` with ${order.paidWith}` : ""}. Thank you!`;

  const itemRows = order.items
    .map(
      (item) => `<tr>
        <td style="${cell}padding:10px 0;border-bottom:1px solid ${c.hairline};">${escapeHtml(item.name)}${
          item.variant ? `<br><span style="${muted}">${escapeHtml(item.variant)}</span>` : ""
        } <span style="${muted}">× ${item.quantity}</span></td>
        <td align="right" style="${cell}padding:10px 0;border-bottom:1px solid ${c.hairline};white-space:nowrap;">${formatInr(item.lineTotalPaise)}</td>
      </tr>`,
    )
    .join("");

  const totalRow = (label: string, value: string, strong = false) => `<tr>
      <td style="${cell}padding:3px 0;${strong ? "font-weight:700;font-size:17px;" : `color:${c.muted};`}">${label}</td>
      <td align="right" style="${cell}padding:3px 0;white-space:nowrap;${strong ? "font-weight:700;font-size:17px;" : ""}">${value}</td>
    </tr>`;

  const totals = [
    totalRow("Items", formatInr(order.subtotalPaise)),
    order.discountPaise > 0 ? totalRow("Coupon discount", `−${formatInr(order.discountPaise)}`) : "",
    totalRow("Shipping", order.shippingPaise === 0 ? "Free" : formatInr(order.shippingPaise)),
    order.giftPackPaise > 0 ? totalRow("Gift pack", formatInr(order.giftPackPaise)) : "",
    order.codFeePaise > 0 ? totalRow("Cash on Delivery fee", formatInr(order.codFeePaise)) : "",
    totalRow("Total", formatInr(order.totalPaise), true),
    order.paymentMethod === "COD" && order.advancePaise > 0
      ? totalRow("Paid online now", formatInr(order.advancePaise)) + totalRow("Pay on delivery", formatInr(order.totalPaise - order.advancePaise), true)
      : "",
  ].join("");

  const addressHtml = [order.address.fullName, ...order.address.lines, `Phone: +91 ${order.address.phone}`]
    .map((line) => escapeHtml(line))
    .join("<br>");

  return {
    subject: `Order ${order.orderNumber} confirmed · Graphene Toys`,
    html: renderLayout({
      preheader: `We've got your order ${order.orderNumber}. Total ${formatInr(order.totalPaise)}.`,
      heading: "Your order is confirmed",
      bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(hello)}</p>
        <p style="margin:0 0 16px;">Thank you for your order. We're getting your toys ready. Your order number is <strong>${escapeHtml(order.orderNumber)}</strong>.</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 4px;">${itemRows}</table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;">${totals}</table>
        ${
          order.giftPackItems.length > 0
            ? `<p style="margin:0 0 4px;font-weight:600;">Packed as a gift</p><p style="margin:0 0 16px;">${escapeHtml(order.giftPackItems.join(", "))}</p>`
            : ""
        }
        <p style="margin:0 0 4px;font-weight:600;">Payment</p>
        <p style="margin:0 0 16px;">${escapeHtml(payLine)}</p>
        <p style="margin:0 0 4px;font-weight:600;">Delivering to</p>
        <p style="margin:0;">${addressHtml}</p>`,
      action: { label: "View your order", url: order.orderUrl },
      footnoteHtml: `Questions about your order? Write to <a href="mailto:${SUPPORT_EMAIL}" style="color:${c.primary};">${SUPPORT_EMAIL}</a> and mention ${escapeHtml(order.orderNumber)}.`,
    }),
    text: [
      hello,
      "",
      `Thank you for your order. Your order number is ${order.orderNumber}.`,
      "",
      ...order.items.map(
        (item) => `- ${item.name}${item.variant ? ` (${item.variant})` : ""} × ${item.quantity}: ${formatInr(item.lineTotalPaise)}`,
      ),
      "",
      `Items: ${formatInr(order.subtotalPaise)}`,
      ...(order.discountPaise > 0 ? [`Coupon discount: −${formatInr(order.discountPaise)}`] : []),
      `Shipping: ${order.shippingPaise === 0 ? "Free" : formatInr(order.shippingPaise)}`,
      ...(order.giftPackPaise > 0 ? [`Gift pack: ${formatInr(order.giftPackPaise)}`] : []),
      ...(order.giftPackItems.length > 0 ? [`Packed as a gift: ${order.giftPackItems.join(", ")}`] : []),
      ...(order.codFeePaise > 0 ? [`Cash on Delivery fee: ${formatInr(order.codFeePaise)}`] : []),
      `Total: ${formatInr(order.totalPaise)}`,
      ...(order.paymentMethod === "COD" && order.advancePaise > 0
        ? [`Paid online now: ${formatInr(order.advancePaise)}`, `Pay on delivery: ${formatInr(order.totalPaise - order.advancePaise)}`]
        : []),
      "",
      `Payment: ${payLine}`,
      "",
      "Delivering to:",
      order.address.fullName,
      ...order.address.lines,
      `Phone: +91 ${order.address.phone}`,
      "",
      `View your order: ${order.orderUrl}`,
      "",
      `Questions? Write to ${SUPPORT_EMAIL} and mention ${order.orderNumber}.`,
    ].join("\n"),
  };
}


// ---------------------------------------------------------------------------
// Shipment updates (ADR-050)
// ---------------------------------------------------------------------------

export type ShipmentMilestone = "shipped" | "out_for_delivery" | "delivered" | "attempt_failed";

export type ShipmentEmailData = {
  milestone: ShipmentMilestone;
  name: string | null;
  orderNumber: string;
  awb: string;
  /** Where the parcel is now, when the courier says. */
  location: string | null;
  /** "Tuesday, 16 Dec" or null. */
  expectedDelivery: string | null;
  /** The courier's reason for a failed attempt. */
  detail: string | null;
  /** Cash to have ready (COD), or null when nothing is due. */
  cashDue: string | null;
  trackUrl: string;
};

const MILESTONE_COPY: Record<ShipmentMilestone, { subject: (n: string) => string; heading: string; lead: string }> = {
  shipped: {
    subject: (n) => `Your order ${n} is on its way`,
    heading: "Your order is on its way",
    lead: "Good news: the courier has picked up your toys and they're on their way to you.",
  },
  out_for_delivery: {
    subject: (n) => `Your order ${n} is out for delivery`,
    heading: "Out for delivery today",
    lead: "Your toys are with the delivery partner and should reach you today.",
  },
  delivered: {
    subject: (n) => `Your order ${n} was delivered`,
    heading: "Delivered",
    lead: "Your toys have arrived. We hope they bring lots of play!",
  },
  attempt_failed: {
    subject: (n) => `We couldn't deliver your order ${n}`,
    heading: "We couldn't deliver your order",
    lead: "The delivery partner tried but couldn't hand over your parcel. They'll usually try again the next working day.",
  },
};

export function shipmentUpdateTemplate(data: ShipmentEmailData): RenderedEmail {
  const c = emailColors;
  const copy = MILESTONE_COPY[data.milestone];
  const hello = greeting(data.name);
  const cell = `font-family:'Instrument Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:22px;color:${c.ink};`;
  const rows: [string, string][] = [
    ["Order", data.orderNumber],
    ["Tracking number", data.awb],
    ["Courier", "Delhivery"],
    ...(data.location && data.milestone !== "delivered" ? ([["Last seen", data.location]] as [string, string][]) : []),
    ...(data.expectedDelivery && data.milestone !== "delivered" ? ([["Expected by", data.expectedDelivery]] as [string, string][]) : []),
    ...(data.cashDue && data.milestone === "out_for_delivery" ? ([["Please keep ready", data.cashDue]] as [string, string][]) : []),
  ];
  const table = rows
    .map(([k, v]) => `<tr><td style="${cell}padding:4px 0;color:${c.muted};">${escapeHtml(k)}</td><td align="right" style="${cell}padding:4px 0;">${escapeHtml(v)}</td></tr>`)
    .join("");
  const reason = data.milestone === "attempt_failed" && data.detail ? `<p style="margin:0 0 16px;"><strong>Reason from the courier:</strong> ${escapeHtml(data.detail)}</p>` : "";

  return {
    subject: `${copy.subject(data.orderNumber)} · Graphene Toys`,
    html: renderLayout({
      preheader: copy.lead,
      heading: copy.heading,
      bodyHtml: `<p style="margin:0 0 12px;">${escapeHtml(hello)}</p>
        <p style="margin:0 0 16px;">${escapeHtml(copy.lead)}</p>
        ${reason}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;">${table}</table>`,
      action: { label: "Track your order", url: data.trackUrl },
      footnoteHtml: `Questions about your order? Write to <a href="mailto:${SUPPORT_EMAIL}" style="color:${c.primary};">${SUPPORT_EMAIL}</a> and mention ${escapeHtml(data.orderNumber)}.`,
    }),
    text: [
      hello,
      "",
      copy.lead,
      ...(data.milestone === "attempt_failed" && data.detail ? ["", `Reason from the courier: ${data.detail}`] : []),
      "",
      ...rows.map(([k, v]) => `${k}: ${v}`),
      "",
      `Track your order: ${data.trackUrl}`,
      "",
      `Questions? Write to ${SUPPORT_EMAIL} and mention ${data.orderNumber}.`,
    ].join("\n"),
  };
}
