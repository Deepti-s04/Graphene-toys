import { cn } from "@/lib/utils";

// The colourful look shared by every toy card (landing Curated toys, /shop, /new-arrivals,
// checkout extras, "more like this"): each age group has its own colour, used on the card's
// border, hard shadow and photo backdrop, and on the age sticker. Palette shades (not fixed
// hex), so the Christmas colours and the dark theme remap them.

export type AgeTone = { photo: string; border: string; sticker: string; star: string };

export const AGE_TONES = {
  "0-2": { photo: "bg-rose-100", border: "border-rose-300", sticker: "[--sticker:var(--color-rose-300)]", star: "text-rose-500" },
  "3-5": { photo: "bg-amber-100", border: "border-amber-300", sticker: "[--sticker:var(--color-amber-300)]", star: "text-amber-500" },
  "6-8": { photo: "bg-emerald-100", border: "border-emerald-300", sticker: "[--sticker:var(--color-emerald-300)]", star: "text-emerald-500" },
  "9-12": { photo: "bg-sky-100", border: "border-sky-300", sticker: "[--sticker:var(--color-sky-300)]", star: "text-sky-500" },
  "13+": { photo: "bg-violet-100", border: "border-violet-300", sticker: "[--sticker:var(--color-violet-300)]", star: "text-violet-500" },
} as const satisfies Record<string, AgeTone>;

export type AgeGroupKey = keyof typeof AGE_TONES;

/** Neutral look for toys with no age range. */
export const ALL_AGES_TONE: AgeTone = {
  photo: "bg-surface-container-low",
  border: "border-outline-variant",
  sticker: "[--sticker:var(--color-outline-variant)]",
  star: "text-amber-500",
};

/** The card's colour comes from the age a toy starts at. */
export function toneForAge(min: number | null): AgeTone {
  if (min === null) return ALL_AGES_TONE;
  if (min <= 2) return AGE_TONES["0-2"];
  if (min <= 5) return AGE_TONES["3-5"];
  if (min <= 8) return AGE_TONES["6-8"];
  if (min <= 12) return AGE_TONES["9-12"];
  return AGE_TONES["13+"];
}

/** Card shell: coloured border and a hard "sticker" shadow that grows when you hover. */
export const cardShell = (tone: AgeTone) =>
  cn(
    "border-2 transition-[transform,box-shadow] duration-200 ease-card [box-shadow:4px_4px_0_0_var(--sticker)] hover:-translate-x-0.5 hover:-translate-y-1 hover:[box-shadow:7px_7px_0_0_var(--sticker)]",
    tone.border,
    tone.sticker,
  );

/** "AGES 3–12" sticker that sits across the bottom edge of the photo, a little crooked. Parent must be `group relative`. */
export function AgeSticker({ min, max, tone }: { min: number | null; max: number | null; tone: AgeTone }) {
  const value = min === null && max === null ? null : max === null || max >= 99 ? `${min ?? 0}+` : `${min ?? 0}–${max}`;
  return (
    <span
      className={cn(
        "absolute -bottom-3.5 left-3 inline-flex -rotate-3 items-baseline gap-1 rounded-full border-2 bg-surface-container-lowest px-3 py-0.5 font-headline text-on-surface shadow-sm transition-transform duration-200 group-hover:rotate-0",
        tone.border,
      )}
    >
      {value ? (
        <>
          <span className="font-body text-[10px] font-bold tracking-wider uppercase">Ages</span>
          <strong className="text-lg leading-none font-extrabold tabular-nums">{value}</strong>
        </>
      ) : (
        <strong className="text-sm leading-none font-extrabold">All ages</strong>
      )}
    </span>
  );
}
