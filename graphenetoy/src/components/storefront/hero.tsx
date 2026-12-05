import Image from "next/image";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { SAMPLE_TOYS } from "@/modules/catalog/sample-toys";

import { HeroSwapHeadline } from "./hero-swap-headline";
import { SurpriseButton } from "./surprise-button";

// Fanned card row: tilt, vertical offset and backdrop per card. The middle card sits on a
// solid colour panel with the toy inset, like a product box on a shelf.
const FAN = [
  { id: "train-track", tilt: "-rotate-6", offset: "translate-y-6", bg: "bg-sky-100", hideOnMobile: true },
  { id: "fox-plush", tilt: "rotate-3", offset: "translate-y-0", bg: "bg-amber-100", hideOnMobile: false },
  { id: "retro-robot", tilt: "rotate-0", offset: "translate-y-3", bg: "bg-light-secondary", featured: true, hideOnMobile: false },
  { id: "pachisi", tilt: "-rotate-3", offset: "translate-y-0", bg: "bg-rose-100", hideOnMobile: false },
  { id: "pastel-box", tilt: "rotate-6", offset: "translate-y-6", bg: "bg-amber-300", hideOnMobile: true },
] as const;

export function Hero() {
  const cards = FAN.map((card) => ({ ...card, toy: SAMPLE_TOYS.find((toy) => toy.id === card.id) })).filter(
    (card) => card.toy,
  );

  return (
    <section className="relative isolate overflow-hidden">
      {/* Dot grid backdrop, faded toward the edges. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(var(--color-light-outline-variant)_1.5px,transparent_1.5px)] bg-size-[22px_22px] mask-[radial-gradient(ellipse_at_top,black_30%,transparent_75%)]"
      />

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

        <ul className="mt-14 flex w-full items-start justify-center" aria-label="Featured toys">
          {cards.map(({ id, tilt, offset, bg, hideOnMobile, toy, ...rest }, i) => {
            const featured = "featured" in rest && rest.featured;
            return (
              <li
                key={id}
                className={cn(
                  "relative -mx-3 w-1/3 shrink-0 transition-[z-index] duration-0 hover:z-20 sm:-mx-4 md:w-1/5",
                  featured ? "z-10" : "z-0",
                  hideOnMobile && "hidden md:block",
                )}
              >
                <a
                  href="#featured-toys"
                  className={cn(
                    "group relative block aspect-[4/5] overflow-hidden rounded-xl border-4 border-light-surface-container-lowest shadow-ambient transition-transform duration-200 ease-card hover:-translate-y-3 hover:rotate-0 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary motion-reduce:transition-none",
                    tilt,
                    offset,
                    bg,
                    featured ? "p-5 sm:p-7" : "",
                  )}
                >
                  <span className={cn("relative block h-full w-full overflow-hidden", featured && "rounded-lg shadow-lg")}>
                    <Image
                      src={toy!.image}
                      alt={toy!.name}
                      fill
                      sizes="(min-width: 1280px) 280px, (min-width: 768px) 20vw, 34vw"
                      preload={i === 2}
                      style={{ objectPosition: toy!.imagePosition }}
                      className="object-cover transition-transform duration-200 ease-card group-hover:scale-105"
                    />
                  </span>
                  <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 translate-y-2 rounded-full bg-light-inverse-surface/90 px-3 py-1 font-mono text-mono-md whitespace-nowrap text-light-inverse-on-surface opacity-0 transition-all duration-200 ease-card group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    {toy!.reelTag}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
