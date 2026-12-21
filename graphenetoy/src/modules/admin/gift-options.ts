import "server-only";

import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { GIFT_GROUPS } from "@/modules/checkout/gift-pack";
import { AppError, notFound } from "@/server/api/errors";

// Admin side of gift packing (ADR-051): prices, stock and visibility of every box, bag, filler,
// treat and extra a shopper can add at checkout. One AuditLog row per change.

const GROUP_KEYS = GIFT_GROUPS.map((g) => g.key) as [string, ...string[]];

export const giftOptionInputSchema = z.object({
  /** Present when editing; absent when adding a new option. */
  id: z.string().min(1).max(64).optional(),
  groupKey: z.enum(GROUP_KEYS),
  label: z.string().trim().min(1, "Give the option a name.").max(60),
  detail: z.string().trim().max(120).default(""),
  emoji: z.string().trim().min(1, "Pick an emoji.").max(8),
  pricePaise: z.number().int().min(0).max(1_000_000),
  /** When off, stock isn't counted and the option can always be chosen. */
  trackStock: z.boolean(),
  onHand: z.number().int().min(0).max(1_000_000),
  isActive: z.boolean(),
});
export type GiftOptionInput = z.infer<typeof giftOptionInputSchema>;

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30) || "item";

export async function listGiftOptionsForAdmin() {
  const rows = await prisma.giftOption.findMany({ orderBy: [{ sortOrder: "asc" }, { label: "asc" }] });
  return GIFT_GROUPS.map((group) => ({ ...group, options: rows.filter((row) => row.groupKey === group.key) }));
}

/** Counts for the page header: how many are active, sold out or running low. */
export async function giftStockSummary() {
  const rows = await prisma.giftOption.findMany({ select: { isActive: true, trackStock: true, onHand: true, reserved: true } });
  const sellable = (r: (typeof rows)[number]) => r.onHand - r.reserved;
  return {
    total: rows.length,
    active: rows.filter((r) => r.isActive).length,
    soldOut: rows.filter((r) => r.isActive && r.trackStock && sellable(r) <= 0).length,
    low: rows.filter((r) => r.isActive && r.trackStock && sellable(r) > 0 && sellable(r) <= 5).length,
  };
}

export async function saveGiftOption(input: GiftOptionInput, adminId: string): Promise<{ id: string }> {
  return prisma.$transaction(async (tx) => {
    if (input.id) {
      await tx.$queryRaw`SELECT "id" FROM "GiftOption" WHERE "id" = ${input.id} FOR UPDATE`;
      const current = await tx.giftOption.findUnique({ where: { id: input.id } });
      if (!current) throw notFound("Gift option");
      if (input.onHand < current.reserved) {
        throw new AppError("CONFLICT", `${current.reserved} are held by open orders right now, so stock can't be set below that.`);
      }
      await tx.giftOption.update({
        where: { id: input.id },
        data: {
          groupKey: input.groupKey,
          label: input.label,
          detail: input.detail,
          emoji: input.emoji,
          pricePaise: input.pricePaise,
          trackStock: input.trackStock,
          onHand: input.onHand,
          isActive: input.isActive,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "gift_option.update",
          targetType: "GiftOption",
          targetId: input.id,
          metadata: {
            from: { pricePaise: current.pricePaise, onHand: current.onHand, trackStock: current.trackStock, isActive: current.isActive },
            to: { pricePaise: input.pricePaise, onHand: input.onHand, trackStock: input.trackStock, isActive: input.isActive },
          },
        },
      });
      return { id: input.id };
    }

    const base = `${input.groupKey}-${slug(input.label)}`;
    let id = base;
    for (let n = 2; await tx.giftOption.findUnique({ where: { id }, select: { id: true } }); n++) id = `${base}-${n}`;
    const last = await tx.giftOption.aggregate({ _max: { sortOrder: true } });
    await tx.giftOption.create({
      data: {
        id,
        groupKey: input.groupKey,
        label: input.label,
        detail: input.detail,
        emoji: input.emoji,
        pricePaise: input.pricePaise,
        trackStock: input.trackStock,
        onHand: input.onHand,
        isActive: input.isActive,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
      },
    });
    await tx.auditLog.create({
      data: { actorId: adminId, action: "gift_option.create", targetType: "GiftOption", targetId: id, metadata: { label: input.label, pricePaise: input.pricePaise, onHand: input.onHand } },
    });
    return { id };
  });
}
