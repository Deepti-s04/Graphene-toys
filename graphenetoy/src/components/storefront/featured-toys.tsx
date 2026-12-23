"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Gift, Heart, LoaderCircle, SearchX, ShoppingCart, Star, X } from "lucide-react";
import { useTransition } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { BuyOnAmazon } from "@/components/shop/buy-on-amazon";
import { AgeSticker, toneForAge } from "@/components/shop/age-style";
import type { StorefrontToy } from "@/modules/catalog/storefront-types";

import { useStorefrontData } from "./storefront-data";

import { BrowseForKid } from "./browse-for-kid";
import { useStorefront, type AgeFilter } from "./storefront-provider";

const AGE_CHIPS: { age: AgeFilter; label: string; idle: string }[] = [
  { age: "all", label: "All ages", idle: "" },
  { age: "0-2", label: "0–2 yrs", idle: "bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100" },
  { age: "3-5", label: "3–5 yrs", idle: "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100" },
  { age: "6-8", label: "6–8 yrs", idle: "bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100" },
  { age: "9-12", label: "9–12 yrs", idle: "bg-sky-50 text-sky-900 border-sky-300 hover:bg-sky-100" },
  { age: "13+", label: "13+ yrs", idle: "bg-violet-50 text-violet-900 border-violet-300 hover:bg-violet-100" },
];

const chipBase =
  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-body text-label-lg transition-[color,background-color,transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:-rotate-1 active:translate-y-0 active:scale-95";

/** "0–2 yrs", "13+ yrs": the numbers in bold, the words regular. */
function BoldNumbers({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\d[\d–+]*)/).map((part, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-extrabold tabular-nums">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** How many toys the landing page's Curated toys section shows at once. */
const CURATED_LIMIT = 12;

export function FeaturedToys() {
  const {
    toys,
    age,
    category,
    wishlistOnly,
    filteredToys,
    filterKey,
    filterByAge,
    filterByCategory,
    toggleWishlistFilter,
    resetFilters,
  } = useStorefront();
  const { total } = useStorefrontData();
  // The landing page shows a taste of the shop; the rest is one click away on /shop.
  const shown = filteredToys.slice(0, CURATED_LIMIT);
  const categoryName = toys.find((toy) => toy.categorySlug === category)?.category ?? category;
  // Chips show their age tint while no age is selected, and turn neutral once one is.
  const agePicked = age !== "all";

  return (
    <section id="featured-toys" className="relative mx-auto max-w-7xl scroll-mt-24 px-gutter-md py-section-lg lg:px-page-margin">
      <Confetti />
      {/* Title on the left, "Shop for a kid" on the right; age chips in a row underneath. */}
      <div className="relative mb-gutter-xl flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Gift badge, as in the owner's mock-up. */}
            <span
              aria-hidden="true"
              className="inline-flex h-14 w-14 shrink-0 -rotate-6 items-center justify-center rounded-2xl bg-amber-400 text-amber-950 shadow-[3px_3px_0_0_var(--color-amber-600)] transition-transform duration-200 hover:rotate-3"
            >
              <Gift className="size-7" strokeWidth={2} />
            </span>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2
                  data-xmas-cap="heading"
                  className="relative font-headline text-headline-lg-mobile font-extrabold text-balance text-light-on-surface lg:text-headline-lg"
                >
                  Curated toys
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 200 12"
                    preserveAspectRatio="none"
                    className="absolute -bottom-2 left-0 h-2.5 w-full text-amber-400"
                  >
                    <path d="M2 7 Q 14 0 26 7 T 50 7 T 74 7 T 98 7 T 122 7 T 146 7 T 170 7 T 198 7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
                  </svg>
                </h2>
                <span className="-rotate-3 rounded-md border-2 border-dashed border-rose-300 bg-rose-50 px-2 py-0.5 font-body text-label-sm font-bold tracking-wide text-rose-900 uppercase">
                  Hand-picked
                </span>
              </div>
              <p className="mt-1 font-body text-body-md text-light-on-surface-variant" aria-live="polite">
                Showing <strong className="font-extrabold tabular-nums text-light-on-surface">{shown.length}</strong> of{" "}
                <strong className="font-extrabold tabular-nums text-light-on-surface">{category === "all" && age === "all" && !wishlistOnly ? total : filteredToys.length}</strong> toys
              </p>
            </div>
          </div>
          <BrowseForKid age={age} onPick={filterByAge} />
        </div>

        <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Filter by age group">
          {AGE_CHIPS.map((chip) => {
            const selected = chip.age === age;
            return (
              <button
                key={chip.age}
                type="button"
                aria-pressed={selected}
                onClick={() => filterByAge(chip.age)}
                className={cn(
                  chipBase,
                  selected
                    ? "bg-light-primary text-light-on-primary shadow-[3px_3px_0_0_var(--color-amber-400)]"
                    : agePicked
                      ? "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
                      : cn("border", chip.idle),
                )}
              >
                <BoldNumbers text={chip.label} />
              </button>
            );
          })}
        </div>
      </div>

      {(category !== "all" || wishlistOnly) && (
        <div className="mb-gutter-lg flex flex-wrap items-center gap-2">
          <span className="font-body text-label-sm text-light-on-surface-variant">Active filter:</span>
          {category !== "all" && (
            <FilterPill label={categoryName} clearLabel="Clear category filter" onClear={() => filterByCategory("all")} />
          )}
          {wishlistOnly && (
            <FilterPill label="Saved toys only" clearLabel="Show all toys" onClear={toggleWishlistFilter} />
          )}
        </div>
      )}

      {shown.length > 0 ? (
        <div key={filterKey} className="grid grid-cols-1 items-stretch gap-gutter-xl sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((toy, i) => (
            <ProductCard key={toy.id} toy={toy} delayMs={Math.min(i * 40, 240)} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-lg bg-light-surface-container-low p-12 text-center">
          <SearchX className="size-9 text-light-outline" aria-hidden="true" />
          <h3 className="font-headline text-title-lg text-light-on-surface">No toys match that filter</h3>
          <p className="max-w-md font-body text-body-md text-light-on-surface-variant">
            Try clearing your search or switching to another age group to see more playthings.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center rounded-full bg-light-primary px-6 py-2.5 font-body text-label-lg text-light-on-primary transition-colors duration-[120ms] hover:bg-light-primary-container"
          >
            Reset filters
          </button>
        </div>
      )}

      <div className="mt-gutter-xl flex justify-center">
        <Link
          href="/shop"
          className="group/more inline-flex items-center gap-2 rounded-full bg-light-primary px-7 py-3 font-body text-label-lg text-light-on-primary transition-colors duration-[120ms] ease-out hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:scale-95"
        >
          View more
          <ArrowRight
            className="size-4 transition-transform duration-200 ease-out group-hover/more:translate-x-1"
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}

function FilterPill({ label, clearLabel, onClear }: { label: string; clearLabel: string; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container px-3.5 py-1.5 font-body text-label-sm text-light-on-surface">
      <span>{label}</span>
      <button
        type="button"
        onClick={onClear}
        aria-label={clearLabel}
        className="inline-flex items-center justify-center rounded-full hover:text-light-primary"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </span>
  );
}

/** The Curated toys card. Also used by the /bestsellers chart. */
export function ProductCard({ toy, delayMs }: { toy: StorefrontToy; delayMs: number }) {
  const { wishlist, toggleWishlist, addToBag, surpriseId } = useStorefront();
  const saved = wishlist.has(toy.id);
  const surprise = surpriseId === toy.id;
  // A toy's id is its catalogue slug: open the real product page.
  const href = `/shop/${toy.id}`;
  const [adding, startAdding] = useTransition();
  const tone = toneForAge(toy.ageMin);

  return (
    <article
      style={{ animationDelay: `${delayMs}ms` }}
      className={cn(
        "group relative flex h-full animate-pop-in flex-col justify-between gap-4 rounded-xl bg-light-surface-container-lowest p-4 transition-[transform,box-shadow] duration-200 ease-card hover:-translate-x-0.5 hover:-translate-y-1",
        surprise
          ? "border-2 border-light-secondary ring-2 ring-light-secondary/20"
          : cn(
              "border-2 [box-shadow:4px_4px_0_0_var(--sticker)] hover:[box-shadow:7px_7px_0_0_var(--sticker)]",
              tone.border,
              tone.sticker,
            ),
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="relative">
        <div className={cn("relative h-48 w-full overflow-hidden rounded-md", tone.photo)}>
          {/* Same destination as the name link below, so keep it out of the tab order. */}
          <Link href={href} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
            <Image
              src={toy.image}
              alt=""
              fill
              sizes="(min-width: 1280px) 280px, (min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover transition-transform duration-200 ease-card group-hover:scale-105"
            />
          </Link>
          {surprise && (
            <span className="pointer-events-none absolute top-2.5 left-2.5 animate-float-slow rounded-full bg-light-secondary px-2.5 py-1 font-mono text-[11px] text-light-on-secondary">
              Surprise Pick!
            </span>
          )}
          <button
            type="button"
            onClick={() => toggleWishlist(toy.id)}
            aria-label={saved ? `Remove ${toy.name} from saved` : `Save ${toy.name} to wishlist`}
            aria-pressed={saved}
            className={cn(
              "absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest/90 transition-transform duration-[120ms] hover:text-light-secondary active:scale-125",
              saved ? "text-light-secondary" : "text-light-on-surface-variant",
            )}
          >
            <Heart className="size-[18px]" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </div>
        {/* Age sticker: straddles the photo's bottom edge, a little crooked, like a sticker on the box. */}
        <AgeSticker min={toy.ageMin} max={toy.ageMax} tone={tone} />
        </div>
        <header className="flex flex-col gap-1 pt-2">
          {/* Only verified-purchase ratings exist, so a toy nobody has reviewed yet shows none. */}
          {toy.rating && (
            <div className="flex items-center justify-end gap-2">
              <span className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface-variant tabular-nums">
                <Star className={cn("size-3.5 fill-current", tone.star)} aria-hidden="true" />
                <strong className="font-extrabold text-light-on-surface">{toy.rating}</strong>
                <span>({toy.reviews})</span>
              </span>
            </div>
          )}
          <h3 className="font-headline text-title-md text-light-on-surface">
            <Link
              href={href}
              className="rounded-sm underline-offset-4 transition-colors duration-[120ms] hover:text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              {toy.name}
            </Link>
          </h3>
          {toy.description && <p className="line-clamp-2 font-body text-body-md text-light-on-surface-variant">{toy.description}</p>}
        </header>
      </div>
      <div className="flex flex-col gap-2.5">
        <footer className="flex items-center justify-between gap-3 border-t border-light-outline-variant/40 pt-3">
          <span className="font-headline text-title-lg font-extrabold text-light-on-surface tabular-nums">{formatInr(toy.pricePaise)}</span>
          <button
            type="button"
            onClick={() => startAdding(async () => {
            await addToBag(toy.id);
          })}
            disabled={adding}
            aria-busy={adding || undefined}
            aria-label={`Add ${toy.name} to bag`}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary px-4 py-2 font-body text-label-lg text-light-on-primary transition-colors duration-[120ms] ease-out hover:bg-light-primary-container active:scale-95 disabled:opacity-70"
          >
            {adding ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShoppingCart className="size-4" aria-hidden="true" />
            )}
            <span>Add</span>
          </button>
        </footer>
        <BuyOnAmazon name={toy.name} size="sm" />
      </div>
    </article>
  );
}

/** Scattered shapes behind the section for a bit of fun. Decorative, never in the way. */
function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      <svg viewBox="0 0 24 24" className="absolute top-10 right-[8%] hidden size-8 rotate-12 text-amber-300 md:block" fill="currentColor"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>
      <svg viewBox="0 0 24 24" className="absolute top-40 right-[3%] hidden size-5 text-rose-300 lg:block" fill="currentColor"><circle cx="12" cy="12" r="10" /></svg>
      <svg viewBox="0 0 40 12" className="absolute top-24 right-[22%] hidden h-3 w-10 text-sky-300 lg:block" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M2 8 Q 8 0 14 8 T 26 8 T 38 8" /></svg>
      <svg viewBox="0 0 24 24" className="absolute top-6 left-[46%] hidden size-5 -rotate-12 text-emerald-300 lg:block" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><path d="M12 3v18M3 12h18" /></svg>
      <svg viewBox="0 0 24 24" className="absolute bottom-24 left-[1%] hidden size-6 rotate-6 text-violet-300 xl:block" fill="currentColor"><path d="M12 3l10 18H2z" /></svg>
      <svg viewBox="0 0 24 24" className="absolute bottom-10 right-[6%] hidden size-7 -rotate-6 text-amber-300 lg:block" fill="currentColor"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>
    </div>
  );
}
