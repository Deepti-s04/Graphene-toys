/**
 * Kids' ages from their birth date (ADR-028). Shared by server and browser code (no Zod,
 * no Prisma). Ages are never stored: they're worked out from the birth date each time, so
 * every kid gets a year older on their birthday without anything running.
 *
 * Dates are calendar dates as `YYYY-MM-DD` strings, so time zones can't shift a birthday.
 */

import { AGE_GROUP_KEYS, AGE_GROUPS, type AgeGroup } from "@/modules/catalog/constants";

export const STORE_TIME_ZONE = "Asia/Kolkata";
/** Oldest kid a profile can be made for, in years. */
export const MAX_KID_AGE = 18;
export const MAX_KIDS_PER_USER = 8;

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date (`YYYY-MM-DD`) in the given time zone; the browser's own when omitted. */
export function todayIso(timeZone?: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split("-").map(Number);
  return [y, m, d];
}

/** True when `iso` is a real calendar date (rejects 2025-02-30). */
export function isRealDate(iso: string): boolean {
  if (!ISO_DATE.test(iso)) return false;
  const [y, m, d] = parts(iso);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** The same date `years` earlier (29 Feb falls back to 28 Feb). */
export function yearsBefore(iso: string, years: number): string {
  const [y, m, d] = parts(iso);
  const date = new Date(Date.UTC(y - years, m - 1, d));
  if (date.getUTCMonth() !== m - 1) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

export type KidAge = { years: number; months: number };

/** Completed years and months on `today`. A 29 Feb birthday counts from 1 Mar in other years. */
export function ageOn(birthDate: string, today: string): KidAge {
  const [by, bm, bd] = parts(birthDate);
  const [ty, tm, td] = parts(today);
  const months = Math.max(0, (ty - by) * 12 + (tm - bm) - (td < bd ? 1 : 0));
  return { years: Math.floor(months / 12), months: months % 12 };
}

export function formatAge({ years, months }: KidAge): string {
  if (years === 0) return months <= 0 ? "Under a month" : `${months} ${months === 1 ? "month" : "months"}`;
  if (years < 3 && months > 0) return `${years} ${years === 1 ? "year" : "years"} ${months} mo`;
  return `${years} ${years === 1 ? "year" : "years"}`;
}

/** The shop's age band for a kid of this many years. */
export function ageGroupFor(years: number): AgeGroup {
  return AGE_GROUP_KEYS.find((key) => years >= AGE_GROUPS[key].min && years <= AGE_GROUPS[key].max) ?? "13+";
}
