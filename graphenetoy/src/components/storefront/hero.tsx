import { ChevronRight } from "lucide-react";
import { Suspense } from "react";

import { getNewArrivals } from "@/modules/catalog/service";

import { HeroSwapHeadline } from "./hero-swap-headline";
import { HeroNewArrivals, HeroNewArrivalsSkeleton } from "./hero-new-arrivals";
import { HeroWeatherBackdrop } from "./hero-weather";
import { SurpriseButton } from "./surprise-button";

export function Hero() {
  return (
    // Pulled up under the transparent header (its height is --site-header-h), so the sky
    // fills the space behind the navbar too.
    <section className="relative isolate -mt-[var(--site-header-h,72px)] overflow-hidden pt-[var(--site-header-h,72px)]">
      {/* Local weather (rain / snow / sun / pleasant sky) behind everything. */}
      <HeroWeatherBackdrop />
      <div className="mx-auto flex max-w-7xl flex-col items-center px-gutter-md pt-gutter-xl pb-section-lg text-center lg:px-page-margin">
        <div>
          <HeroSwapHeadline />
        </div>

        <p className="mt-5 max-w-xl [text-shadow:0_1px_0_rgb(255_255_255/0.8)] font-body text-body-lg text-pretty text-light-on-surface-variant">
          Safe, screen-free toys that keep kids curious, creative and happily busy, picked by age or play
          style.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a
            href="#featured-toys"
            className="group inline-flex items-center justify-center gap-2 rounded-full bg-light-primary px-6 py-3 font-body text-label-lg font-bold text-light-on-primary shadow-md transition-[background-color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-light-primary-container hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:translate-y-0 active:scale-95"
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
  const toys = await getNewArrivals(12);
  if (toys.length === 0) return null;
  return <HeroNewArrivals toys={toys} />;
}
