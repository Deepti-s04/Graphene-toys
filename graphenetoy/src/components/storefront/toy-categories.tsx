import {
  ArrowRight,
  Baby,
  Bot,
  Box,
  Car,
  Dices,
  Gamepad2,
  Gift,
  Music,
  Palette,
  PawPrint,
  Puzzle,
  Scooter,
  Sparkles,
  Wind,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { getCategoryTree } from "@/modules/catalog/service";

// "Explore by toy type" on the landing page. The cards are the store's real top-level categories
// (with their live toy counts) and each opens Shop all already filtered to that category
// (/shop?category=<slug>), instead of only reshuffling the curated strip above (ADR-047).

const CARD_LIMIT = 9;
/** Not a real shelf: where imported toys wait for a category. */
const HIDDEN_SLUGS = new Set(["uncategorised"]);

// Tailwind needs whole class names in source, so each tint is spelled out. Cards cycle through them.
const TINTS = [
  { card: "bg-sky-50 border-sky-300/80 hover:bg-sky-100/80", chip: "bg-sky-600" },
  { card: "bg-amber-50 border-amber-300/80 hover:bg-amber-100/80", chip: "bg-amber-500" },
  { card: "bg-rose-50 border-rose-300/80 hover:bg-rose-100/80", chip: "bg-rose-500" },
  { card: "bg-emerald-50 border-emerald-300/80 hover:bg-emerald-100/80", chip: "bg-emerald-600" },
  { card: "bg-violet-50 border-violet-300/80 hover:bg-violet-100/80", chip: "bg-violet-600" },
  { card: "bg-teal-50 border-teal-300/80 hover:bg-teal-100/80", chip: "bg-teal-600" },
] as const;

/** First match wins; anything else gets the sparkle. */
const ICONS: [RegExp, LucideIcon][] = [
  [/remote|drone|robot/, Bot],
  [/vehicle|car|truck/, Car],
  [/block|building/, Box],
  [/soft|plush|animal|dino/, PawPrint],
  [/board|game-?s?$/, Dices],
  [/electronic/, Gamepad2],
  [/puzzle|educational/, Puzzle],
  [/art|craft/, Palette],
  [/outdoor/, Scooter],
  [/music/, Music],
  [/baby|toddler/, Baby],
  [/christmas|gift/, Gift],
  [/bubble|ball|fidget/, Wind],
  [/gadget|utility/, Wrench],
];
const iconFor = (slug: string): LucideIcon => ICONS.find(([re]) => re.test(slug))?.[1] ?? Sparkles;

export async function ToyCategories() {
  const roots = (await getCategoryTree()).filter((category) => !HIDDEN_SLUGS.has(category.slug));
  const stocked = roots.filter((category) => category.productCount > 0).sort((a, b) => b.productCount - a.productCount);
  // A shop that is still filling up shows its shelves without counts rather than one lonely card.
  const showCounts = stocked.length >= 3;
  const cards = (showCounts ? stocked : roots).slice(0, CARD_LIMIT);
  if (cards.length === 0) return null;

  return (
    <section id="toy-categories" className="mx-auto max-w-7xl scroll-mt-24 px-gutter-md py-section-lg lg:px-page-margin">
      <div className="mb-gutter-xl flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-headline text-headline-lg-mobile text-balance text-light-on-surface lg:text-headline-lg">Explore by toy type</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">Pick a shelf and see every toy on it in the shop.</p>
        </div>
        <Link
          href="/shop"
          className="group inline-flex items-center gap-2 font-body text-label-lg font-semibold text-light-primary underline-offset-4 hover:underline"
        >
          Shop all toys
          <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((category, i) => {
          const tint = TINTS[i % TINTS.length];
          const Icon = iconFor(category.slug);
          return (
            <Link
              key={category.id}
              href={`/shop?category=${encodeURIComponent(category.slug)}`}
              className={cn(
                "group flex h-full items-center justify-between gap-4 rounded-xl border p-7 text-left transition-[translate,background-color] duration-200 ease-card hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary",
                tint.card,
              )}
            >
              <div className="flex min-w-0 flex-col gap-1.5">
                <h3 className="font-headline text-title-lg text-light-on-surface">{category.name}</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {showCounts ? `${category.productCount} ${category.productCount === 1 ? "toy" : "toys"}` : "Shop the range"}
                </p>
              </div>
              <span
                className={cn(
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white transition-transform duration-200 ease-card group-hover:scale-110 group-hover:-rotate-6",
                  tint.chip,
                )}
              >
                <Icon className="size-6" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
