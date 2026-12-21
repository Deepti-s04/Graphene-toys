"use client";

import Image from "next/image";
import { Star } from "lucide-react";

import { cn } from "@/lib/utils";
import { AGE_LABELS, SITE_IMAGES, type AgeGroup } from "@/modules/catalog/sample-toys";

import { useStorefront } from "./storefront-provider";

const cardClass =
  "group h-full rounded-xl border text-left transition-[translate,background-color] duration-200 ease-card hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary";

// Tailwind needs whole class names in source, so each tint is spelled out.
const AGE_CARDS: {
  age: AgeGroup;
  title: string;
  blurb: string;
  card: string;
  badge: string;
}[] = [
  {
    age: "0-2",
    title: "Little Hands",
    blurb: "Soft plush & first blocks.",
    card: "bg-rose-50 border-rose-300/80 hover:bg-rose-100/80",
    badge: "text-rose-900 bg-rose-200/70",
  },
  {
    age: "3-5",
    title: "Mini Makers",
    blurb: "Train tracks & art kits.",
    card: "bg-amber-50 border-amber-300/80 hover:bg-amber-100/80",
    badge: "text-amber-900 bg-amber-200/70",
  },
  {
    age: "6-8",
    title: "Curious Explorers",
    blurb: "Wind-up robots & active play.",
    card: "bg-emerald-50 border-emerald-300/80 hover:bg-emerald-100/80",
    badge: "text-emerald-900 bg-emerald-200/70",
  },
  {
    age: "9-12",
    title: "Young Builders",
    blurb: "Circuit kits & strategy games.",
    card: "bg-sky-50 border-sky-300/80 hover:bg-sky-100/80",
    badge: "text-sky-900 bg-sky-200/70",
  },
  {
    age: "13+",
    title: "Big Kid Lab",
    blurb: "Complex builds & tabletop.",
    card: "bg-violet-50 border-violet-300/80 hover:bg-violet-100/80",
    badge: "text-violet-900 bg-violet-200/70",
  },
];

export function ShopByAge() {
  const { filterByAge, resetFilters } = useStorefront();
  return (
    <section id="shop-by-age" className="mx-auto max-w-7xl px-gutter-md py-section-lg lg:px-page-margin">
      <div className="mb-gutter-xl flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-headline text-headline-lg-mobile text-balance text-light-on-surface lg:text-headline-lg">
            Shop by age group
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Pick a stage to filter toys tailored to their milestones.
          </p>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="self-start font-body text-label-lg text-light-primary hover:underline sm:self-auto"
        >
          View all ages
        </button>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-5">
        {AGE_CARDS.map((card) => (
          <button
            key={card.age}
            type="button"
            onClick={() => filterByAge(card.age)}
            className={cn(cardClass, card.card, "flex flex-col justify-between gap-5 p-6")}
          >
            <div className="flex w-full items-center justify-between">
              <span className={cn("rounded-full px-3 py-1 font-mono text-mono-md", card.badge)}>
                {AGE_LABELS[card.age]} yrs
              </span>
              <Image
                src={SITE_IMAGES.ages[card.age]}
                alt=""
                width={96}
                height={96}
                className="h-12 w-12 shrink-0 rounded-2xl border-2 border-white object-cover shadow-sm transition-transform duration-200 ease-card group-hover:scale-110 group-hover:-rotate-6"
              />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-title-md text-light-on-surface">{card.title}</h3>
              <p className="font-body text-body-md text-light-on-surface-variant">{card.blurb}</p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

// "New collection" photo strip sliding left-to-right; pauses on hover.
export function CollectionShowcase() {
  const { toys, filterByAge } = useStorefront();
  return (
    <section
      aria-label="New collection showcase"
      className="overflow-hidden border-y border-sky-300/70 bg-linear-to-r from-sky-50 via-emerald-50/70 to-amber-50/80 py-section"
    >
      <div className="mx-auto mb-gutter-lg flex max-w-7xl items-center justify-between gap-4 px-gutter-md lg:px-page-margin">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-light-secondary text-light-on-secondary">
            <Star className="size-[18px] fill-current animate-spin-slow" aria-hidden="true" />
          </span>
          <h2 className="font-headline text-title-lg text-light-on-surface">New collection spotlight</h2>
        </div>
        <span className="font-mono text-mono-md text-light-on-surface-variant">Hover to pause · Tap to explore</span>
      </div>

      {/* Two copies of the strip; spacing sits on each card so the loop point lines up. */}
      <div className="animate-marquee-reverse items-stretch px-4">
        {[0, 1].map((copy) =>
          toys.map((toy) => (
            <button
              key={`${copy}-${toy.id}`}
              type="button"
              tabIndex={copy === 0 ? undefined : -1}
              aria-hidden={copy === 0 ? undefined : true}
              onClick={() => filterByAge(toy.ageGroup)}
              className="group mr-gutter-md flex w-56 shrink-0 flex-col gap-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3 text-left transition-transform duration-200 ease-card hover:-translate-y-1"
            >
              <div className="relative h-36 w-full overflow-hidden rounded-md bg-light-surface-container-low">
                <Image
                  src={toy.image}
                  alt={toy.name}
                  fill
                  sizes="224px"
                  style={{ objectPosition: toy.imagePosition }}
                  className="object-cover transition-transform duration-200 ease-card group-hover:scale-105"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-headline text-title-md text-light-on-surface">{toy.name}</span>
                <span className="shrink-0 font-mono text-mono-md text-light-tertiary">{AGE_LABELS[toy.ageGroup]}</span>
              </div>
            </button>
          )),
        )}
      </div>
    </section>
  );
}
