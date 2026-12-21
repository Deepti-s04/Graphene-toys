import { ChevronRight } from "lucide-react";
import { Suspense, type ReactNode } from "react";

import { getNewArrivals } from "@/modules/catalog/service";
import { SAMPLE_TOYS } from "@/modules/catalog/sample-toys";
import type { NewArrival } from "@/modules/catalog/types";

import { HeroSwapHeadline } from "./hero-swap-headline";
import { HeroNewArrivals, HeroNewArrivalsSkeleton } from "./hero-new-arrivals";
import { SurpriseButton } from "./surprise-button";

/** The fan needs this many cards to look right. */
const MIN_FAN = 5;

/** `backdrop` replaces the dot grid (the landing page passes the Christmas scene, ADR-031). */
export function Hero({ backdrop }: { backdrop?: ReactNode } = {}) {
  return (
    // Pulled up under the transparent header (its height is --site-header-h), so the dots
    // fill the space behind the navbar too.
    <section className="sky-scope relative isolate -mt-[var(--site-header-h,72px)] overflow-hidden pt-[var(--site-header-h,72px)]">
      {backdrop ?? (
        // Dot grid backdrop, faded toward the edges.
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(var(--color-light-outline-variant)_1.5px,transparent_1.5px)] bg-size-[22px_22px] mask-[radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
        />
      )}
      <div className="mx-auto flex max-w-7xl flex-col items-center px-gutter-md pt-gutter-xl pb-section-lg text-center lg:px-page-margin">
        <div>
          <HeroSwapHeadline />
        </div>

        <p className="mt-5 max-w-xl [text-shadow:0_1px_0_rgb(255_255_255/0.8)] font-body text-body-lg text-pretty text-light-on-surface-variant sky-ink-muted">
          Safe, screen-free toys that keep kids curious, creative and happily busy, picked by age or play
          style.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a
            href="#featured-toys"
            className="xmas-cta group inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3 font-body text-label-lg font-bold text-light-on-primary shadow-md transition-[background-color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-light-primary-container hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:translate-y-0 active:scale-95"
          >
            Shop now
            <ChevronRight className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
          <SurpriseButton wiggle>Surprise us!</SurpriseButton>
        </div>

        <Suspense fallback={<HeroNewArrivalsSkeleton />}>
          <NewArrivalsFan />
        </Suspense>
      </div>
    </section>
  );
}

/** Newest toys from the catalogue (cached; refreshed when products change). */
async function NewArrivalsFan() {
  const arrivals = await getNewArrivals(12);
  // A new catalogue has few (or no) published toys with photos yet: top the fan up with the
  // bundled sample photos so the hero keeps its shape. They link to the shop, not to a product.
  const have = new Set(arrivals.map((toy) => toy.slug));
  const fill: NewArrival[] = SAMPLE_TOYS.filter((toy) => !have.has(toy.id)).map((toy) => ({
    slug: toy.id,
    name: toy.name,
    categoryName: toy.category,
    image: { url: toy.image, alt: toy.name },
    href: "/shop",
  }));
  const toys = arrivals.length >= MIN_FAN ? arrivals : [...arrivals, ...fill].slice(0, 12);
  return <HeroNewArrivals toys={toys} />;
}
