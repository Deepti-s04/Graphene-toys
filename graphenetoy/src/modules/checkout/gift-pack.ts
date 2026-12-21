import { z } from "zod";

// Gift packing at checkout (ADR-038, ADR-051). The shopper picks one or more gift boxes, then what
// goes with them: carry bags, shredded filler, chocolates, stickers and extras, each with its own
// quantity, plus a message card. The options, prices and stock live in the database (`GiftOption`,
// managed by the admin); this file holds only what browser and server share: the group headings,
// the shapes, the input schema and the price helpers. The browser sends ids, quantities and text,
// never prices: the server prices the ids again from the database (rule 5).

export type GiftGroupKey = "box" | "bag" | "shred" | "chocolates" | "stickers" | "extras";

export const GIFT_GROUPS = [
  { key: "box", title: "Gift boxes", hint: "At least one. With more than one, tell us below how to split the toys." },
  { key: "bag", title: "Carry bags", hint: "To carry the boxes to the party." },
  { key: "shred", title: "Shredded filler", hint: "Cushions the toys. One pack fills one box." },
  { key: "chocolates", title: "Chocolates", hint: "Packed sealed, away from the toys." },
  { key: "stickers", title: "Stickers", hint: "A little bonus to open." },
  { key: "extras", title: "Little extras", hint: "Add as many as you like." },
] as const satisfies readonly { key: GiftGroupKey; title: string; hint: string }[];
export type GiftGroup = (typeof GIFT_GROUPS)[number];

export const GIFT_GROUP_TITLE: Record<string, string> = Object.fromEntries(GIFT_GROUPS.map((g) => [g.key, g.title]));

/** An option as the shopper sees it. `available` is how many can still be ordered (null = no limit). */
export type GiftOption = {
  id: string;
  groupKey: GiftGroupKey;
  label: string;
  detail: string;
  emoji: string;
  pricePaise: number;
  available: number | null;
};

/** Most of one option in a single order (bulk return-gift orders run to 100+ toys). */
export const GIFT_ITEM_MAX_QTY = 200;
export const GIFT_MESSAGE_MAX = 200;
export const GIFT_NOTE_MAX = 300;

/** What the browser sends. Only ids, quantities and text; never prices. */
export const giftPackSchema = z.object({
  items: z
    .array(z.object({ id: z.string().min(1).max(64), quantity: z.number().int().min(1).max(GIFT_ITEM_MAX_QTY) }))
    .min(1, "Choose at least one gift box.")
    .max(40)
    .refine((list) => new Set(list.map((i) => i.id)).size === list.length, "Each gift item can be listed once."),
  message: z
    .string()
    .trim()
    .max(GIFT_MESSAGE_MAX, `Keep the message under ${GIFT_MESSAGE_MAX} characters.`)
    .transform((text) => text.replace(/\s+/g, " ")),
  /** How to split toys and extras across several boxes. */
  note: z.string().trim().max(GIFT_NOTE_MAX, `Keep the packing note under ${GIFT_NOTE_MAX} characters.`).default(""),
  /** Leave the price list out of the box (the invoice goes to the buyer by email). */
  hidePrices: z.boolean(),
});
export type GiftPackSelection = z.infer<typeof giftPackSchema>;

/** Browser-side state: option id → quantity, plus the text fields. */
export type GiftQuantities = Record<string, number>;
export type GiftPackDraft = { quantities: GiftQuantities; message: string; note: string; hidePrices: boolean };

/** A sensible start: the first gift box that can be ordered. */
export function defaultGiftPack(options: readonly GiftOption[]): GiftPackDraft {
  const box = options.find((o) => o.groupKey === "box" && (o.available === null || o.available > 0));
  return { quantities: box ? { [box.id]: 1 } : {}, message: "", note: "", hidePrices: true };
}

/** Draft → what the server accepts (drops zero quantities). */
export function toGiftPackInput(draft: GiftPackDraft) {
  return {
    items: Object.entries(draft.quantities)
      .filter(([, quantity]) => quantity > 0)
      .map(([id, quantity]) => ({ id, quantity })),
    message: draft.message,
    note: draft.note,
    hidePrices: draft.hidePrices,
  };
}

export type GiftPackLine = { option: GiftOption; quantity: number; linePaise: number };

/** The chosen options, in display order, each with its quantity and line price. */
export function giftPackLines(items: readonly { id: string; quantity: number }[], options: readonly GiftOption[]): GiftPackLine[] {
  const byId = new Map(options.map((o) => [o.id, o]));
  return options.flatMap((option) => {
    const item = items.find((i) => i.id === option.id);
    if (!item || item.quantity < 1 || !byId.has(option.id)) return [];
    return [{ option, quantity: item.quantity, linePaise: option.pricePaise * item.quantity }];
  });
}

export function giftPackPaise(items: readonly { id: string; quantity: number }[], options: readonly GiftOption[]): number {
  return giftPackLines(items, options).reduce((sum, line) => sum + line.linePaise, 0);
}

export function giftBoxCount(items: readonly { id: string; quantity: number }[], options: readonly GiftOption[]): number {
  const boxes = new Set(options.filter((o) => o.groupKey === "box").map((o) => o.id));
  return items.reduce((sum, item) => sum + (boxes.has(item.id) ? item.quantity : 0), 0);
}

/** Stored on the order (`Order.giftPackSnapshot`) so packers see exactly what was bought. */
export type GiftPackSnapshot = {
  items: { group: string; id: string; label: string; unitPricePaise: number; quantity: number; linePaise: number }[];
  message: string;
  note: string;
  hidePrices: boolean;
  totalPaise: number;
};

/** Reads a stored snapshot defensively (it's JSON from the database). */
export function readGiftPackSnapshot(value: unknown): GiftPackSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<GiftPackSnapshot>;
  if (!Array.isArray(v.items)) return null;
  return {
    items: v.items
      .filter((i) => i && typeof i.label === "string")
      .map((i) => {
        const quantity = typeof i.quantity === "number" ? i.quantity : 1;
        const unit = typeof i.unitPricePaise === "number" ? i.unitPricePaise : 0;
        return { ...i, quantity, unitPricePaise: unit, linePaise: typeof i.linePaise === "number" ? i.linePaise : unit * quantity };
      }),
    message: typeof v.message === "string" ? v.message : "",
    note: typeof v.note === "string" ? v.note : "",
    hidePrices: Boolean(v.hidePrices),
    totalPaise: typeof v.totalPaise === "number" ? v.totalPaise : 0,
  };
}

/** "2 × Festive red & gold box" (no "1 ×" for single items). */
export function giftItemLabel(item: { label: string; quantity: number }): string {
  return item.quantity > 1 ? `${item.quantity} × ${item.label}` : item.label;
}
