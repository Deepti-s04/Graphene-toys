import { z } from "zod";

// Coupon form input (admin). Money arrives as rupees typed by a person and becomes integer
// paise here; dates arrive as "YYYY-MM-DDTHH:mm" in India time and become UTC instants.

const rupees = z
  .string()
  .trim()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter an amount like 100 or 99.50.")
  .transform((v) => Math.round(Number(v) * 100));
const optionalRupees = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .pipe(rupees.nullable());
const optionalInt = (max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max), { message: `A whole number from 1 to ${max}.` })
    .transform((v) => (v === "" ? null : Number(v)));

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
export function istToDate(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) throw new Error("bad date");
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - IST_OFFSET_MS);
}
/** A UTC instant as "YYYY-MM-DDTHH:mm" in India time, for <input type="datetime-local">. */
export function dateToIst(date: Date | null): string {
  return date ? new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 16) : "";
}
/** A minute ago in India time, so a new coupon is live as soon as it is saved. */
export function defaultCouponStart(): string {
  return dateToIst(new Date(Date.now() - 60_000));
}
const dateText = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time.");

export const couponInputSchema = z
  .object({
    id: z.string().max(64).optional(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,24}$/, "3–24 letters, numbers, - or _ (no spaces)."),
    title: z.string().trim().min(3, "Give it a short title.").max(80),
    description: z.string().trim().max(200).optional().default(""),
    type: z.enum(["PERCENT", "FLAT"]),
    /** Percent (1–100) for PERCENT, rupees for FLAT. */
    value: z.string().trim().min(1, "Enter a value."),
    maxDiscount: optionalRupees,
    minSubtotal: z
      .string()
      .trim()
      .transform((v) => (v === "" ? "0" : v))
      .pipe(rupees),
    startsAt: dateText,
    expiresAt: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .pipe(dateText.nullable()),
    usageLimit: optionalInt(10_000_000),
    perUserLimit: z.coerce.number().int().min(1, "At least 1.").max(100),
    firstOrderOnly: z.boolean(),
    isListed: z.boolean(),
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.type === "PERCENT") {
      if (!/^\d{1,3}$/.test(v.value) || Number(v.value) < 1 || Number(v.value) > 100) {
        ctx.addIssue({ code: "custom", path: ["value"], message: "A percentage from 1 to 100." });
      }
    } else if (!/^\d{1,7}(\.\d{1,2})?$/.test(v.value) || Number(v.value) <= 0) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "An amount in rupees, like 100." });
    }
    if (v.expiresAt && istToDate(v.expiresAt) <= istToDate(v.startsAt)) {
      ctx.addIssue({ code: "custom", path: ["expiresAt"], message: "Must be after the start." });
    }
  });

export type CouponInput = z.infer<typeof couponInputSchema>;
