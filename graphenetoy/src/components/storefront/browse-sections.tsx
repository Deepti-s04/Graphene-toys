"use client";

import Image from "next/image";
import { Star } from "lucide-react";

import { ageLabel } from "@/components/shop/shop-options";
import { ageGroupOfMin } from "@/modules/catalog/storefront-types";

import { useStorefront } from "./storefront-provider";

// "New collection" photo strip sliding left-to-right; pauses on hover.
export function CollectionShowcase() {
  const { toys, filterByAge } = useStorefront();
  // Nothing to show on an empty shelf; never an empty strip.
  if (toys.length === 0) return null;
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
              onClick={() => filterByAge(ageGroupOfMin(toy.ageMin) ?? "all")}
              className="group mr-gutter-md flex w-56 shrink-0 flex-col gap-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3 text-left transition-transform duration-200 ease-card hover:-translate-y-1"
            >
              <div className="relative h-36 w-full overflow-hidden rounded-md bg-light-surface-container-low">
                <Image
                  src={toy.image}
                  alt={toy.name}
                  fill
                  sizes="224px"
                  className="object-cover transition-transform duration-200 ease-card group-hover:scale-105"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-headline text-title-md text-light-on-surface">{toy.name}</span>
                <span className="shrink-0 font-mono text-mono-md text-light-tertiary">{ageLabel(toy.ageMin, toy.ageMax).replace("Ages ", "")}</span>
              </div>
            </button>
          )),
        )}
      </div>
    </section>
  );
}
