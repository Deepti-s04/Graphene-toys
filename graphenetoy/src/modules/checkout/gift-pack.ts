import { z } from "zod";

// Gift packing at checkout (ADR-038). The shopper picks one or more gift boxes, then what goes
// with them: carry bags, shredded filler, chocolates, stickers and extras, each with its own
// quantity, plus a message card. Shared by server and browser: the browser shows the price,
// the server works it out again from the ids and quantities (rule 5), so the price list lives
// only here.
//
// PLACEHOLDER PRICES: confirm every option and price with the owner before launch.

export type GiftOption = {
  /** Unique across all groups (prefixed with the group), so a selection is just id → quantity. */
  id: string;
  label: string;
  detail: string;
  pricePaise: number;
  emoji: string;
};

export type GiftGroup = {
  key: "box" | "bag" | "shred" | "chocolates" | "stickers" | "extras";
  title: string;
  hint: string;
  options: readonly GiftOption[];
};

export const GIFT_GROUPS = [
  {
    key: "box",
    title: "Gift boxes",
    hint: "At least one. With more than one, tell us below how to split the toys.",
    options: [
      { id: "box-kraft", label: "Classic kraft box", detail: "Brown kraft box, satin ribbon and bow", pricePaise: 9_900, emoji: "📦" },
      { id: "box-festive", label: "Festive red & gold box", detail: "Glossy red box, gold ribbon, gift tag", pricePaise: 14_900, emoji: "🎁" },
      { id: "box-keepsake", label: "Keepsake toy chest", detail: "Sturdy reusable box with a lid, for toys later", pricePaise: 24_900, emoji: "🧰" },
    ],
  },
  {
    key: "bag",
    title: "Carry bags",
    hint: "To carry the boxes to the party.",
    options: [
      { id: "bag-paper", label: "Printed paper bag", detail: "Strong handles, festive print", pricePaise: 4_900, emoji: "🛍️" },
      { id: "bag-jute", label: "Reusable jute bag", detail: "Eco-friendly, carries the box easily", pricePaise: 9_900, emoji: "👜" },
      { id: "bag-fabric", label: "Premium fabric tote", detail: "Soft cotton tote the child can keep", pricePaise: 14_900, emoji: "🎒" },
    ],
  },
  {
    key: "shred",
    title: "Shredded filler",
    hint: "Free, cushions the toys. One pack fills one box.",
    options: [
      { id: "shred-rainbow", label: "Rainbow crinkle", detail: "Bright mixed colours", pricePaise: 0, emoji: "🌈" },
      { id: "shred-redgold", label: "Red & gold", detail: "Festive and sparkly", pricePaise: 0, emoji: "✨" },
      { id: "shred-pastel", label: "Pastel", detail: "Soft pinks, blues and mint", pricePaise: 0, emoji: "🍬" },
      { id: "shred-kraft", label: "Eco kraft", detail: "Recycled brown paper", pricePaise: 0, emoji: "🍂" },
    ],
  },
  {
    key: "chocolates",
    title: "Chocolates",
    hint: "Packed sealed, away from the toys.",
    options: [
      { id: "choc-mini", label: "Mini chocolates", detail: "5 milk chocolate bites", pricePaise: 9_900, emoji: "🍫" },
      { id: "choc-assorted", label: "Assorted box", detail: "12 milk, dark and fruit-nut pieces", pricePaise: 24_900, emoji: "🎂" },
      { id: "choc-sugarfree", label: "Sugar-free pack", detail: "6 sugar-free pieces", pricePaise: 14_900, emoji: "🥜" },
    ],
  },
  {
    key: "stickers",
    title: "Stickers",
    hint: "A little bonus to open.",
    options: [
      { id: "stk-sheet", label: "Sticker sheet", detail: "One sheet of 30 fun stickers", pricePaise: 2_900, emoji: "⭐" },
      { id: "stk-book", label: "Sticker book", detail: "100+ stickers with a scene to fill", pricePaise: 7_900, emoji: "📒" },
      { id: "stk-puffy", label: "Puffy 3D stickers", detail: "Squishy stickers kids love", pricePaise: 4_900, emoji: "💫" },
    ],
  },
  {
    key: "extras",
    title: "Little extras",
    hint: "Add as many as you like.",
    options: [
      { id: "x-card", label: "Greeting card", detail: "Your message, handwritten by our team", pricePaise: 0, emoji: "💌" },
      { id: "x-nametag", label: "Name tag", detail: "The child's name on a gift tag", pricePaise: 2_900, emoji: "🏷️" },
      { id: "x-balloons", label: "Balloons", detail: "5 colourful balloons (flat)", pricePaise: 4_900, emoji: "🎈" },
      { id: "x-confetti", label: "Confetti pouch", detail: "Paper confetti for the big reveal", pricePaise: 2_900, emoji: "🎊" },
      { id: "x-bubbles", label: "Bubble wand", detail: "Mini bubble wand", pricePaise: 3_900, emoji: "🫧" },
      { id: "x-crayons", label: "Mini crayon set", detail: "8 crayons and a colouring sheet", pricePaise: 5_900, emoji: "🖍️" },
      { id: "x-tattoos", label: "Temporary tattoos", detail: "Skin-safe, washable", pricePaise: 3_900, emoji: "🦄" },
    ],
  },
] as const satisfies readonly GiftGroup[];

type AnyOption = (typeof GIFT_GROUPS)[number]["options"][number];
export type GiftOptionId = AnyOption["id"];

const OPTIONS = new Map<string, { group: GiftGroup; option: GiftOption }>(
  GIFT_GROUPS.flatMap((group) => group.options.map((option) => [option.id, { group, option }] as const)),
);
const OPTION_IDS = [...OPTIONS.keys()] as [GiftOptionId, ...GiftOptionId[]];

/** Most of one option in a single order (bulk return-gift orders run to 100+ toys). */
export const GIFT_ITEM_MAX_QTY = 200;
export const GIFT_MESSAGE_MAX = 200;
export const GIFT_NOTE_MAX = 300;

/** Option id → quantity. Missing or 0 means not chosen. */
export type GiftQuantities = Partial<Record<GiftOptionId, number>>;

/** What the browser sends. Only ids, quantities and text; never prices. */
export const giftPackSchema = z
  .object({
    items: z
      .array(z.object({ id: z.enum(OPTION_IDS), quantity: z.number().int().min(1).max(GIFT_ITEM_MAX_QTY) }))
      .min(1)
      .max(OPTION_IDS.length)
      .refine((list) => new Set(list.map((i) => i.id)).size === list.length, "Each gift item can be listed once.")
      .refine((list) => list.some((i) => i.id.startsWith("box-")), "Choose at least one gift box.")
      .transform((list) => [...list].sort((a, b) => OPTION_IDS.indexOf(a.id) - OPTION_IDS.indexOf(b.id))),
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

/** Browser-side state: quantities per option plus the text fields. */
export type GiftPackDraft = { quantities: GiftQuantities; message: string; note: string; hidePrices: boolean };

export const DEFAULT_GIFT_PACK: GiftPackDraft = {
  quantities: { "box-festive": 1, "bag-paper": 1, "shred-rainbow": 1, "stk-sheet": 1, "x-card": 1 },
  message: "",
  note: "",
  hidePrices: true,
};

/** Draft → what the server accepts (drops zero quantities). */
export function toGiftPackInput(draft: GiftPackDraft) {
  return {
    items: Object.entries(draft.quantities)
      .filter(([, quantity]) => (quantity ?? 0) > 0)
      .map(([id, quantity]) => ({ id: id as GiftOptionId, quantity: quantity as number })),
    message: draft.message,
    note: draft.note,
    hidePrices: draft.hidePrices,
  };
}

export type GiftPackLine = { group: string; option: GiftOption; quantity: number; linePaise: number };

/** The chosen options, in display order, each with its quantity and line price. */
export function giftPackLines(items: readonly { id: string; quantity: number }[]): GiftPackLine[] {
  return items.flatMap(({ id, quantity }) => {
    const found = OPTIONS.get(id);
    if (!found || quantity < 1) return [];
    return [{ group: found.group.title, option: found.option, quantity, linePaise: found.option.pricePaise * quantity }];
  });
}

export function giftPackPaise(items: readonly { id: string; quantity: number }[]): number {
  return giftPackLines(items).reduce((sum, line) => sum + line.linePaise, 0);
}

export function giftBoxCount(items: readonly { id: string; quantity: number }[]): number {
  return items.reduce((sum, item) => sum + (item.id.startsWith("box-") ? item.quantity : 0), 0);
}

/** Stored on the order (`Order.giftPackSnapshot`) so packers see exactly what was bought. */
export type GiftPackSnapshot = {
  items: { group: string; id: string; label: string; unitPricePaise: number; quantity: number; linePaise: number }[];
  message: string;
  note: string;
  hidePrices: boolean;
  totalPaise: number;
};

export function giftPackSnapshot(pack: GiftPackSelection): GiftPackSnapshot {
  const lines = giftPackLines(pack.items);
  return {
    items: lines.map(({ group, option, quantity, linePaise }) => ({
      group,
      id: option.id,
      label: option.label,
      unitPricePaise: option.pricePaise,
      quantity,
      linePaise,
    })),
    message: pack.message,
    note: pack.note,
    hidePrices: pack.hidePrices,
    totalPaise: lines.reduce((sum, line) => sum + line.linePaise, 0),
  };
}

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
