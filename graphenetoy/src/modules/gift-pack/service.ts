import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { sortedBy, compareIds } from "@/lib/lock-order";
import { prisma } from "@/lib/prisma";
import { AppError } from "@/server/api/errors";

import {
  GIFT_GROUP_TITLE,
  giftPackLines,
  type GiftGroupKey,
  type GiftOption,
  type GiftPackSelection,
  type GiftPackSnapshot,
} from "@/modules/checkout/gift-pack";

// Gift packing on the server (ADR-051): the options shoppers can pick, pricing a selection from
// the database, and the stock that backs it. Stock works like toy stock (rule 3): a hold when the
// order is placed (`reserved`), a sale when it is confirmed (`onHand` and `reserved` drop), a
// release when the order times out, and a restock when an admin cancels it. Options that don't
// track stock are never counted.

type Tx = Prisma.TransactionClient;
type Db = Tx | typeof prisma;

export type ResolvedGiftLine = {
  id: string;
  groupKey: GiftGroupKey;
  label: string;
  unitPricePaise: number;
  quantity: number;
  linePaise: number;
};

/** The options a shopper can pick right now (active ones; sold-out ones are listed as 0 available). */
export async function listGiftOptions(db: Db = prisma): Promise<GiftOption[]> {
  const rows = await db.giftOption.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
  return rows.map((row) => ({
    id: row.id,
    groupKey: row.groupKey as GiftGroupKey,
    label: row.label,
    detail: row.detail,
    emoji: row.emoji,
    pricePaise: row.pricePaise,
    available: row.trackStock ? Math.max(0, row.onHand - row.reserved) : null,
  }));
}

/**
 * Prices a selection from the database. Rejects unknown or paused options, a selection without a
 * gift box, and quantities beyond what is in stock. Returns what the order stores.
 */
export async function resolveGiftPack(
  selection: GiftPackSelection,
  db: Db = prisma,
): Promise<{ lines: ResolvedGiftLine[]; snapshot: GiftPackSnapshot; totalPaise: number }> {
  const options = await listGiftOptions(db);
  const byId = new Map(options.map((option) => [option.id, option]));
  for (const item of selection.items) {
    const option = byId.get(item.id);
    if (!option) throw new AppError("CONFLICT", "A gift item you picked isn't available any more. Please review your gift pack.");
    if (option.available !== null && item.quantity > option.available) {
      throw new AppError(
        "CONFLICT",
        option.available === 0
          ? `Sorry, “${option.label}” is out of stock. Remove it from your gift pack.`
          : `Only ${option.available} of “${option.label}” left. Lower the quantity in your gift pack.`,
      );
    }
  }
  if (!selection.items.some((item) => byId.get(item.id)?.groupKey === "box")) {
    throw new AppError("VALIDATION_ERROR", "Choose at least one gift box, or switch gift packing off.");
  }

  const priced = giftPackLines(selection.items, options);
  // Claimed in id order, after the toys, so two orders sharing options can't deadlock.
  const lines: ResolvedGiftLine[] = [...priced].sort((a, b) => compareIds(a.option.id, b.option.id)).map(({ option, quantity, linePaise }) => ({
    id: option.id,
    groupKey: option.groupKey,
    label: option.label,
    unitPricePaise: option.pricePaise,
    quantity,
    linePaise,
  }));
  const totalPaise = lines.reduce((sum, line) => sum + line.linePaise, 0);
  const snapshot: GiftPackSnapshot = {
    items: lines.map((line) => ({
      group: GIFT_GROUP_TITLE[line.groupKey] ?? line.groupKey,
      id: line.id,
      label: line.label,
      unitPricePaise: line.unitPricePaise,
      quantity: line.quantity,
      linePaise: line.linePaise,
    })),
    message: selection.message,
    note: selection.note,
    hidePrices: selection.hidePrices,
    totalPaise,
  };
  return { lines, snapshot, totalPaise };
}

// ---------------------------------------------------------------------------
// Stock (all inside the order's transaction)
// ---------------------------------------------------------------------------

/**
 * Holds the chosen quantities. The WHERE keeps 0 <= reserved <= onHand, so two shoppers can't both
 * get the last box. Throws a CONFLICT (rolling the whole order back) if anything ran out.
 */
export async function reserveGiftStock(tx: Tx, orderId: string, lines: readonly ResolvedGiftLine[], expiresAt: Date) {
  for (const line of lines) {
    const rows = await tx.$queryRaw<{ trackStock: boolean }[]>`
      UPDATE "GiftOption"
      SET "reserved" = "reserved" + CASE WHEN "trackStock" THEN ${line.quantity} ELSE 0 END, "updatedAt" = now()
      WHERE "id" = ${line.id} AND "isActive" = true AND (NOT "trackStock" OR "onHand" - "reserved" >= ${line.quantity})
      RETURNING "trackStock"`;
    if (rows.length !== 1) {
      throw new AppError("CONFLICT", `Sorry, “${line.label}” doesn't have ${line.quantity} left. Lower the quantity in your gift pack.`);
    }
    await tx.orderGiftItem.create({
      data: { orderId, giftOptionId: line.id, quantity: line.quantity, tracked: rows[0].trackStock, expiresAt },
    });
  }
}

/** The order is paid or confirmed: held units become sold (onHand and reserved both drop). */
export async function commitGiftStock(tx: Tx, orderId: string) {
  const held = await tx.orderGiftItem.findMany({ where: { orderId, status: "ACTIVE" } }).then(sortedBy("giftOptionId"));
  for (const item of held) {
    if (item.tracked) {
      const updated = await tx.$executeRaw`
        UPDATE "GiftOption"
        SET "onHand" = "onHand" - ${item.quantity}, "reserved" = "reserved" - ${item.quantity}, "updatedAt" = now()
        WHERE "id" = ${item.giftOptionId} AND "reserved" >= ${item.quantity} AND "onHand" >= ${item.quantity}`;
      if (updated !== 1) throw new Error(`Gift stock invariant broken committing ${item.id}`);
    }
    await tx.orderGiftItem.update({ where: { id: item.id }, data: { status: "COMMITTED", committedAt: new Date() } });
  }
}

/** The hold ended without a sale (timeout, failed payment setup): give the units back. */
export async function releaseGiftStock(tx: Tx, orderId: string) {
  const held = await tx.orderGiftItem.findMany({ where: { orderId, status: "ACTIVE" } }).then(sortedBy("giftOptionId"));
  for (const item of held) {
    if (item.tracked) {
      await tx.$executeRaw`
        UPDATE "GiftOption" SET "reserved" = GREATEST("reserved" - ${item.quantity}, 0), "updatedAt" = now()
        WHERE "id" = ${item.giftOptionId}`;
    }
    await tx.orderGiftItem.update({ where: { id: item.id }, data: { status: "RELEASED", releasedAt: new Date() } });
  }
}

/** An admin cancelled the order: sold units go back on the shelf, held units are released. */
export async function restockGiftStock(tx: Tx, orderId: string) {
  const items = await tx.orderGiftItem.findMany({ where: { orderId, status: { in: ["ACTIVE", "COMMITTED"] } } }).then(sortedBy("giftOptionId"));
  for (const item of items) {
    if (item.tracked) {
      if (item.status === "COMMITTED") {
        await tx.$executeRaw`UPDATE "GiftOption" SET "onHand" = "onHand" + ${item.quantity}, "updatedAt" = now() WHERE "id" = ${item.giftOptionId}`;
      } else {
        await tx.$executeRaw`
          UPDATE "GiftOption" SET "reserved" = GREATEST("reserved" - ${item.quantity}, 0), "updatedAt" = now()
          WHERE "id" = ${item.giftOptionId}`;
      }
    }
    await tx.orderGiftItem.update({ where: { id: item.id }, data: { status: "RELEASED", releasedAt: new Date() } });
  }
}

/**
 * Payment arrived after the hold expired: take the units again if they are still there. Checks all
 * of them first (rows locked) and takes none unless every one is available, so a `false` leaves
 * the stock untouched. Returns true when there is nothing to take.
 */
export async function retakeGiftStock(tx: Tx, orderId: string): Promise<boolean> {
  const items = await tx.orderGiftItem.findMany({ where: { orderId, status: { not: "COMMITTED" } } }).then(sortedBy("giftOptionId"));
  if (items.length === 0) return true;
  const rows = await tx.$queryRaw<{ id: string; trackStock: boolean; isActive: boolean; sellable: number }[]>`
    SELECT "id", "trackStock", "isActive", ("onHand" - "reserved")::int AS "sellable" FROM "GiftOption"
    WHERE "id" IN (${Prisma.join(items.map((item) => item.giftOptionId))}) ORDER BY "id" COLLATE "C" FOR UPDATE`;
  const options = new Map(rows.map((row) => [row.id, row]));
  const enough = items.every((item) => {
    const option = options.get(item.giftOptionId);
    return option && (!option.trackStock || option.sellable >= item.quantity);
  });
  if (!enough) return false;
  for (const item of items) {
    const tracked = options.get(item.giftOptionId)!.trackStock;
    if (tracked) {
      await tx.$executeRaw`UPDATE "GiftOption" SET "reserved" = "reserved" + ${item.quantity}, "updatedAt" = now() WHERE "id" = ${item.giftOptionId}`;
    }
    await tx.orderGiftItem.update({
      where: { id: item.id },
      data: { status: "ACTIVE", tracked, releasedAt: null, expiresAt: new Date() },
    });
  }
  return true;
}
