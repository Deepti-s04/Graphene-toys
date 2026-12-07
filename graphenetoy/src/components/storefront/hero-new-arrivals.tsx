"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";
import type { NewArrival } from "@/modules/catalog/types";

// The hero's fanned row of five toys: a random five of the newest arrivals, picked in the
// browser on each visit (the server sends the newest dozen). The cards stay hidden until
// the pick is made, then pop in, so the server's order never flashes. Below the fan, a
// "New arrivals" link opens /new-arrivals.

/** Slots left to right: tilt, vertical offset and backdrop. The middle card is featured. */
const SLOTS = [
  { tilt: "-rotate-6", offset: "translate-y-6", bg: "bg-sky-100", hideOnMobile: true, featured: false },
  { tilt: "rotate-3", offset: "translate-y-0", bg: "bg-amber-100", hideOnMobile: false, featured: false },
  { tilt: "rotate-0", offset: "translate-y-3", bg: "bg-light-secondary", hideOnMobile: false, featured: true },
  { tilt: "-rotate-3", offset: "translate-y-0", bg: "bg-rose-100", hideOnMobile: false, featured: false },
  { tilt: "rotate-6", offset: "translate-y-6", bg: "bg-amber-300", hideOnMobile: true, featured: false },
] as const;

function pickRandom<T>(items: T[], count: number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function HeroNewArrivals({ toys }: { toys: NewArrival[] }) {
  const [picked, setPicked] = useState<NewArrival[] | null>(null);
  useEffect(() => {
    // Random per visit, so it can only be chosen after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPicked(pickRandom(toys, SLOTS.length));
  }, [toys]);

  const shown = picked ?? toys.slice(0, SLOTS.length);

  return (
    <div className="mt-14 flex w-full flex-col items-center gap-gutter-lg">
      <ul className="flex w-full items-start justify-center" aria-label="New arrivals">
        {shown.map((toy, i) => {
          const slot = SLOTS[i];
          return (
            <li
              key={toy.slug}
              style={{ animationDelay: `${i * 70}ms` }}
              className={cn(
                "relative -mx-3 w-1/3 shrink-0 transition-[z-index] duration-0 hover:z-20 sm:-mx-4 md:w-1/5",
                slot.featured ? "z-10" : "z-0",
                slot.hideOnMobile && "hidden md:block",
                picked ? "animate-pop-in" : "invisible",
              )}
            >
              <Link
                href={`/shop/${toy.slug}`}
                className={cn(
                  "group relative block aspect-[4/5] overflow-hidden rounded-xl border-4 border-light-surface-container-lowest shadow-ambient transition-transform duration-200 ease-card hover:-translate-y-3 hover:rotate-0 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary motion-reduce:transition-none",
                  slot.tilt,
                  slot.offset,
                  slot.bg,
                  slot.featured && "p-5 sm:p-7",
                )}
              >
                <span className={cn("relative block h-full w-full overflow-hidden", slot.featured && "rounded-lg shadow-lg")}>
                  <Image
                    src={toy.image.url}
                    alt={toy.image.alt}
                    fill
                    sizes="(min-width: 1280px) 280px, (min-width: 768px) 20vw, 34vw"
                    preload={i === 2}
                    className="object-cover transition-transform duration-200 ease-card group-hover:scale-105"
                  />
                </span>
                <span className="pointer-events-none absolute bottom-3 left-1/2 max-w-[90%] -translate-x-1/2 translate-y-2 truncate rounded-full bg-light-inverse-surface/90 px-3 py-1 font-body text-label-sm whitespace-nowrap text-light-inverse-on-surface opacity-0 transition-all duration-200 ease-card group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                  {toy.name}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <Link
        href="/new-arrivals"
        className="group inline-flex items-center gap-2 rounded-full bg-light-surface-container-lowest/90 px-5 py-2 font-headline text-title-md text-light-on-surface shadow-sm ring-1 ring-light-outline-variant backdrop-blur-sm transition-[translate,box-shadow,color] duration-200 hover:-translate-y-0.5 hover:text-light-primary hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
      >
        <span className="rounded-full bg-light-secondary px-2 py-0.5 font-body text-label-sm text-light-on-secondary">New</span>
        New arrivals
        <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
      </Link>
    </div>
  );
}

/** Same footprint as the fan, shown while the newest toys load. */
export function HeroNewArrivalsSkeleton() {
  return <div aria-hidden="true" className="mt-14 h-[min(22rem,60vw)] w-full" />;
}
