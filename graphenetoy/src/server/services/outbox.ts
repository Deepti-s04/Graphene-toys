import "server-only";

import { prisma } from "@/lib/prisma";
import { OUTBOX_EVENT_NAMES } from "@/server/inngest/events";

/**
 * Outbox dispatcher (RFC §5.5, rule 10). Business code writes an `OutboxEvent` in the same
 * transaction as the change that must trigger background work; this forwards pending rows
 * to Inngest. If Inngest was down when the order was placed, the next sweep catches up, so
 * a confirmed order always gets its notifications.
 *
 * Duplicates are harmless: each Inngest event uses the outbox row's idempotency key as its
 * id (Inngest drops repeats), and the handlers check what was already sent.
 */

export type OutboxSender = (event: { id: string; name: string; data: Record<string, unknown> }) => Promise<void>;

const MAX_ATTEMPTS = 10;

/** Forwards due, pending rows. Returns how many went out and how many failed this sweep. */
export async function dispatchOutbox(send: OutboxSender, limit = 50): Promise<{ dispatched: number; failed: number }> {
  const rows = await prisma.outboxEvent.findMany({
    where: { status: "PENDING", availableAt: { lte: new Date() }, eventType: { in: Object.keys(OUTBOX_EVENT_NAMES) } },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  let dispatched = 0;
  let failed = 0;
  for (const row of rows) {
    const payload = (row.payload ?? {}) as { orderId?: string };
    try {
      await send({ id: row.idempotencyKey, name: OUTBOX_EVENT_NAMES[row.eventType], data: { orderId: payload.orderId ?? row.aggregateId } });
      // Only claim it if nobody else did meanwhile.
      await prisma.outboxEvent.updateMany({
        where: { id: row.id, status: "PENDING" },
        data: { status: "DISPATCHED", attemptCount: { increment: 1 }, lastErrorCode: null },
      });
      dispatched++;
    } catch (error) {
      failed++;
      const attempts = row.attemptCount + 1;
      console.error(`[outbox] dispatch of ${row.eventType} ${row.aggregateId} failed (attempt ${attempts})`, error);
      await prisma.outboxEvent.update({
        where: { id: row.id },
        data: {
          attemptCount: attempts,
          lastErrorCode: error instanceof Error ? error.name.slice(0, 60) : "dispatch_error",
          // Back off 1, 2, 4 … 60 minutes between tries.
          availableAt: new Date(Date.now() + Math.min(2 ** (attempts - 1), 60) * 60_000),
          status: attempts >= MAX_ATTEMPTS ? "FAILED" : "PENDING",
        },
      });
    }
  }
  return { dispatched, failed };
}

/** The handler finished its work for this event. */
export async function markOutboxProcessed(idempotencyKey: string): Promise<void> {
  await prisma.outboxEvent.updateMany({
    where: { idempotencyKey, status: { in: ["PENDING", "DISPATCHED"] } },
    data: { status: "PROCESSED", processedAt: new Date() },
  });
}
