"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Gift, Heart, LoaderCircle, SearchX, ShoppingCart, X } from "lucide-react";
import { useTransition } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { BuyOnAmazon } from "@/components/shop/buy-on-amazon";
import { AGE_LABELS, type SampleToy } from "@/modules/catalog/sample-toys";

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
  "inline-flex items-center gap-2 rounded-full px-4 py-2 font-body text-label-lg transition-colors duration-[120ms] ease-out";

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
  // Chips show their age tint while no age is selected, and turn neutral once one is.
  const agePicked = age !== "all";

  return (
    <section id="featured-toys" className="mx-auto max-w-7xl scroll-mt-24 px-gutter-md py-section-lg lg:px-page-margin">
      {/* Title on the left, "Shop for a kid" on the right; age chips in a row underneath. */}
      <div className="mb-gutter-xl flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Gift badge, as in the owner's mock-up. */}
            <span
              aria-hidden="true"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-amber-950 shadow-sm"
            >
              <Gift className="size-6" strokeWidth={1.75} />
            </span>
            <div className="flex flex-col gap-1">
              <h2
                data-xmas-cap="heading"
                className="font-headline text-headline-lg-mobile text-balance text-light-on-surface lg:text-headline-lg"
              >
                Curated toys
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant" aria-live="polite">
                Showing {filteredToys.length} of {toys.length} toys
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
                    ? "bg-light-primary text-light-on-primary"
                    : agePicked
                      ? "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
                      : cn("border", chip.idle),
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {(category !== "all" || wishlistOnly) && (
        <div className="mb-gutter-lg flex flex-wrap items-center gap-2">
          <span className="font-body text-label-sm text-light-on-surface-variant">Active filter:</span>
          {category !== "all" && (
            <FilterPill label={category} clearLabel="Clear category filter" onClear={() => filterByCategory("all")} />
          )}
          {wishlistOnly && (
            <FilterPill label="Saved toys only" clearLabel="Show all toys" onClear={toggleWishlistFilter} />
          )}
        </div>
      )}

      {filteredToys.length > 0 ? (
        <div key={filterKey} className="grid grid-cols-1 items-stretch gap-gutter-xl sm:grid-cols-2 lg:grid-cols-4">
          {filteredToys.map((toy, i) => (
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
export function ProductCard({ toy, delayMs }: { toy: SampleToy; delayMs: number }) {
  const { wishlist, toggleWishlist, addToBag, surpriseId } = useStorefront();
  const saved = wishlist.has(toy.id);
  const surprise = surpriseId === toy.id;
  // Sample toy ids match catalogue slugs: open the real product page.
  const href = `/shop/${toy.id}`;
  const [adding, startAdding] = useTransition();

  return (
    <article
      style={{ animationDelay: `${delayMs}ms` }}
      className={cn(
        "group flex h-full animate-pop-in flex-col justify-between gap-4 rounded-xl bg-light-surface-container-lowest p-4 transition-transform duration-200 ease-card hover:-translate-y-1",
        surprise
          ? "border-2 border-light-secondary ring-2 ring-light-secondary/20"
          : "border border-light-outline-variant",
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="relative h-48 w-full overflow-hidden rounded-md bg-light-surface-container-low">
          {/* Same destination as the name link below, so keep it out of the tab order. */}
          <Link href={href} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
            <Image
              src={toy.image}
              alt=""
              fill
              sizes="(min-width: 1280px) 280px, (min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              style={{ objectPosition: toy.imagePosition }}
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
        <header className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-mono-md text-light-tertiary">Ages {AGE_LABELS[toy.ageGroup]}</span>
            <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
              {toy.rating} ★ ({toy.reviews})
            </span>
          </div>
          <h3 className="font-headline text-title-md text-light-on-surface">
            <Link
              href={href}
              className="rounded-sm underline-offset-4 transition-colors duration-[120ms] hover:text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              {toy.name}
            </Link>
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant">{toy.description}</p>
        </header>
      </div>
      <div className="flex flex-col gap-2.5">
        <footer className="flex items-center justify-between gap-3 border-t border-light-outline-variant/40 pt-3">
          <span className="font-headline text-title-lg text-light-on-surface tabular-nums">{formatInr(toy.pricePaise)}</span>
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
