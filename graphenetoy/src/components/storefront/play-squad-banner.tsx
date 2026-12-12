import Image from "next/image";
import { BookOpen } from "lucide-react";

import { SAMPLE_TOYS, SITE_IMAGES } from "@/modules/catalog/sample-toys";

import { SurpriseButton } from "./surprise-button";

export function PlaySquadBanner() {
  return (
    <section aria-label="Storybook Play Squad" className="mx-auto max-w-7xl px-gutter-md pt-section-lg lg:px-page-margin">
      <div className="grid grid-cols-1 items-center gap-8 rounded-xl border border-amber-300/80 bg-linear-to-r from-amber-50 via-rose-50/70 to-sky-50 p-6 lg:grid-cols-12 lg:p-10">
        <div className="lg:col-span-6">
          <div className="relative h-64 overflow-hidden rounded-xl border-2 border-white bg-sky-50 shadow-sm sm:h-72">
            <Image
              src={SITE_IMAGES.playSquad}
              alt="Child playing among big colourful soft blocks"
              fill
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
          </div>
        </div>
        <div className="flex flex-col items-start gap-4 lg:col-span-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/70 px-3.5 py-1 font-mono text-mono-md text-amber-950">
            <BookOpen className="size-4" aria-hidden="true" />
            Storybook Play Squad
          </span>
          <h2 className="font-headline text-headline-lg-mobile text-balance text-light-on-surface lg:text-headline-lg">
            Where every toy sparks a new adventure!
          </h2>
          <p className="max-w-prose font-body text-body-md text-pretty text-light-on-surface-variant">
            From tiny stacking blocks to circuit kits and cozy plush pals, our play crew helps kids build, imagine, and
            play screen-free.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#featured-toys"
              className="xmas-cta inline-flex items-center justify-center rounded-full bg-light-primary px-6 py-2.5 font-body text-label-lg text-light-on-primary transition-colors duration-[120ms] hover:bg-light-primary-container"
            >
              Meet all {SAMPLE_TOYS.length} toys
            </a>
            <SurpriseButton size="md">Pick a random pal</SurpriseButton>
          </div>
        </div>
      </div>
    </section>
  );
}
