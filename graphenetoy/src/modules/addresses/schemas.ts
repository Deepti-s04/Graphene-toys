import { z } from "zod";

import { INDIAN_STATES } from "@/modules/checkout/constants";

// Delivery address input, field for field what Amazon India asks for (ADR-016).

export const ADDRESS_LABELS = ["Home", "Work", "Other"] as const;
export const MAX_ADDRESSES_PER_USER = 20;

const text = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .min(min, message)
    .max(max, `Use ${max} characters or fewer.`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .optional()
    .transform((value) => value || undefined);

/** "+91 98765-43210", "098765 43210", "9876543210" → "9876543210". */
export const indianMobileSchema = z
  .string()
  .transform((value) => value.replace(/[\s()-]/g, "").replace(/^(\+?91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number starting with 6, 7, 8 or 9."));

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code.");

export const addressInputSchema = z.object({
  fullName: text(2, 80, "Enter the recipient's full name."),
  phone: indianMobileSchema,
  pincode: pincodeSchema,
  line1: text(3, 120, "Enter the flat, house number, building or company."),
  line2: text(3, 120, "Enter the area, street, sector or village."),
  landmark: optionalText(80),
  city: text(2, 60, "Enter the town or city."),
  state: z.enum(INDIAN_STATES, { error: "Choose a state." }),
  label: z.enum(ADDRESS_LABELS).default("Home"),
  isDefault: z.boolean().default(false),
  deliveryInstructions: optionalText(240),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

export type AddressInput = z.input<typeof addressInputSchema>;
export type AddressData = z.output<typeof addressInputSchema>;
