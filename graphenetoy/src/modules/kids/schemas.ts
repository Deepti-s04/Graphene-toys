import { z } from "zod";

import { KID_GENDERS } from "./types";
import { isRealDate, ISO_DATE, MAX_KID_AGE, STORE_TIME_ZONE, todayIso, yearsBefore } from "./age";

// Kid profile input (ADR-028). The age isn't sent: it comes from the birth date.

export const kidInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your kid's name.")
    .max(40, "Use 40 characters or fewer.")
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u, "Use letters, spaces, dots, apostrophes or hyphens."),
  birthDate: z
    .string()
    .regex(ISO_DATE, "Pick a date of birth.")
    .refine(isRealDate, "Pick a real date.")
    .refine((value) => value <= todayIso(STORE_TIME_ZONE), "Date of birth can't be in the future.")
    .refine(
      (value) => value > yearsBefore(todayIso(STORE_TIME_ZONE), MAX_KID_AGE + 1),
      `Kid profiles are for ages 0–${MAX_KID_AGE}.`,
    ),
  gender: z.enum(KID_GENDERS, "Pick one."),
});

export type KidInput = z.infer<typeof kidInputSchema>;
