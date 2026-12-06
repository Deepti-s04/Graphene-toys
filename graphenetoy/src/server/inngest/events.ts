/**
 * Inngest event names and payloads (RFC §5.5). Outbox rows (`OutboxEvent.eventType`,
 * written in the same transaction as the change) are forwarded as these events.
 */
export const ORDER_CONFIRMED = "order/confirmed";

export type OrderConfirmedEvent = {
  name: typeof ORDER_CONFIRMED;
  data: { orderId: string };
};

/** Outbox `eventType` → Inngest event name. Unknown types stay pending until supported. */
export const OUTBOX_EVENT_NAMES: Record<string, string> = {
  "order.confirmed": ORDER_CONFIRMED,
};
