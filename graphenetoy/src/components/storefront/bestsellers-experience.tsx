"use client";

import { ArrowRight, Crown, Medal, Shuffle } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { type RankedToy } from "@/modules/catalog/bestsellers";

import { BestsellerDrop } from "./bestseller-drop";
import { BestsellerPodium } from "./bestseller-podium";
import { ProductCard } from "./featured-toys";
import { useBestsellers } from "./use-bestsellers";

// /bestsellers page body: the scene (ribbon, falling cards) with a control to re-drop the
// pile, then the ranked list. Ranked by units sold, rating and review count (ADR-033).

const MEDALS = [
  "bg-amber-300 text-amber-950 ring-amber-400",
  "bg-slate-200 text-slate-800 ring-slate-300",
  "bg-orange-300 text-orange-950 ring-orange-400",
];

export function BestsellersExperience() {
  const hydrated = useHydrated();
  const [round, setRound] = useState(0);
  const ranked = useBestsellers();
  const laptop = useIsLaptop();

  return (
    <>
      <section className="mx-auto max-w-7xl px-gutter-md pt-gutter-lg pb-section lg:px-page-margin">
        <div className="mb-gutter-md flex flex-wrap items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <p className="font-mono text-mono-md text-light-tertiary">Ranked by sales, ratings &amp; reviews</p>
            <h1 className="font-headline text-headline-lg-mobile text-balance md:text-headline-lg">
              The toys everyone&apos;s talking about
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Play-all-day favourites
            </p>
          </div>
          {/* The falling-cards scene is laptop-only (lg+); phones get the podium. */}
          <div className="hidden flex-wrap items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => setRound((n) => n + 1)}
              className="group inline-flex items-center gap-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-4 py-2 font-body text-label-lg text-light-on-surface shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95"
            >
              <Shuffle className="size-4 transition-transform duration-300 group-hover:rotate-180" aria-hidden="true" />
              Drop them again
            </button>
          </div>
        </div>

        {/* Phones and tablets: the header menu's podium, steps rising for 3rd, 2nd, then 1st. */}
        <div className="rounded-xl border border-amber-300/70 bg-linear-to-b from-amber-50 to-amber-100/60 px-2 pt-4 pb-0 shadow-[0_12px_32px_-16px_rgb(120_80_20/0.35)] lg:hidden">
          {hydrated && !laptop ? <BestsellerPodium key={round} toys={ranked} onNavigate={() => {}} /> : <div className="h-72" />}
        </div>

        <div className="hidden rounded-xl border border-slate-400/70 lg:block bg-linear-to-b from-slate-50 to-slate-200/70 shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_12px_32px_-16px_rgb(51_65_85/0.35)]">
          {hydrated && laptop ? (
            // `round` re-mounts the scene: a fresh random pile drops in. Not mounted on phones,
            // so its animations don't run off screen.
            <BestsellerDrop key={round} toys={ranked} variant="page" />
          ) : (
            <div className="h-[min(44rem,calc(100dvh-8rem))] min-h-[40rem]" />
          )}
        </div>
      </section>

      <RankedList ranked={ranked} />
    </>
  );
}

const LAPTOP = "(min-width: 1024px)";

/** True at the lg breakpoint and up (laptops). False on the server. */
function useIsLaptop() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(LAPTOP);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(LAPTOP).matches,
    () => false,
  );
}

function RankedList({ ranked }: { ranked: RankedToy[] }) {
  const reduceMotion = useReducedMotion();
  return (
    <section aria-labelledby="ranked-title" className="mx-auto max-w-7xl px-gutter-md pb-section-lg lg:px-page-margin">
      <div className="mb-gutter-lg flex items-end justify-between gap-gutter-md">
        <h2 id="ranked-title" className="font-headline text-headline-md">
          The full chart
        </h2>
        <Link
          href="/shop"
          className="xmas-cta group/all inline-flex items-center gap-2 rounded-full bg-light-primary px-5 py-2.5 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:scale-95"
        >
          Shop every toy
          <ArrowRight className="size-4 transition-transform duration-200 group-hover/all:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
      <ol className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-4">
        {ranked.map((toy, i) => (
          <motion.li
            key={toy.id}
            initial={reduceMotion ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45, delay: (i % 4) * 0.07, ease: [0.2, 0, 0, 1] }}
          >
            <RankedCard toy={toy} rank={i} />
          </motion.li>
        ))}
      </ol>

      {/* End of the chart: on to every toy. */}
      <div className="mt-gutter-xl flex justify-center">
        <Link
          href="/shop"
          className="xmas-cta group/explore inline-flex items-center gap-2 rounded-full bg-light-primary px-7 py-3 font-body text-label-lg font-bold text-light-on-primary shadow-md transition-[background-color,translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:translate-y-0 active:scale-95"
        >
          Explore all
          <ArrowRight
            className="size-4 transition-transform duration-200 group-hover/explore:translate-x-1"
            aria-hidden="true"
          />
        </Link>
      </div>
    </section>
  );
}

/** One toy in the chart: the landing page's Curated toys card (heart, rating, Add, Buy on
 *  Amazon), with its rank medal on the corner. */
function RankedCard({ toy, rank }: { toy: RankedToy; rank: number }) {
  return (
    <div className="group/rank relative h-full">
      <span
        className={cn(
          "absolute -top-3 -left-3 z-20 flex size-10 items-center justify-center rounded-full font-headline text-title-md shadow-md ring-2 transition-transform duration-200 group-hover/rank:-rotate-12 group-hover/rank:scale-110",
          MEDALS[rank] ?? "bg-light-surface-container text-light-on-surface ring-light-outline-variant",
        )}
      >
        {rank === 0 ? <Crown className="size-5" aria-label="Number 1" /> : rank < 3 ? <Medal className="size-5" aria-label={`Number ${rank + 1}`} /> : `#${rank + 1}`}
      </span>
      <ProductCard toy={toy} delayMs={0} />
    </div>
  );
}
