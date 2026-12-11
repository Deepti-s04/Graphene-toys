"use client";

import { Crown, Medal, Shuffle, Star } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { type RankedToy } from "@/modules/catalog/bestsellers";
import { AGE_LABELS } from "@/modules/catalog/sample-toys";

import { BestsellerDrop } from "./bestseller-drop";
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
          <div className="flex flex-wrap items-center gap-2">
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

        <div className="rounded-xl border border-slate-400/70 bg-linear-to-b from-slate-50 to-slate-200/70 shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_12px_32px_-16px_rgb(51_65_85/0.35)]">
          {hydrated ? (
            // `round` re-mounts the scene: a fresh random pile drops in.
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

function RankedList({ ranked }: { ranked: RankedToy[] }) {
  const reduceMotion = useReducedMotion();
  return (
    <section aria-labelledby="ranked-title" className="mx-auto max-w-7xl px-gutter-md pb-section-lg lg:px-page-margin">
      <div className="mb-gutter-lg flex items-end justify-between gap-gutter-md">
        <h2 id="ranked-title" className="font-headline text-headline-md">
          The full chart
        </h2>
        <Link href="/shop" className="font-body text-label-lg text-light-primary underline-offset-4 hover:underline">
          Shop every toy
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
            <Link
              href={`/shop/${toy.id}`}
              className="group relative flex h-full flex-col gap-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-4 transition-[translate,box-shadow] duration-200 ease-card hover:-translate-y-1.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span
                className={cn(
                  "absolute -top-3 -left-3 z-10 flex size-10 items-center justify-center rounded-full font-headline text-title-md shadow-md ring-2 transition-transform duration-200 group-hover:-rotate-12 group-hover:scale-110",
                  MEDALS[i] ?? "bg-light-surface-container text-light-on-surface ring-light-outline-variant",
                )}
              >
                {i === 0 ? <Crown className="size-5" aria-label="Number 1" /> : i < 3 ? <Medal className="size-5" aria-label={`Number ${i + 1}`} /> : `#${i + 1}`}
              </span>
              <span className="relative block h-44 overflow-hidden rounded-md bg-light-surface-container-low">
                <Image
                  src={toy.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 100vw"
                  style={{ objectPosition: toy.imagePosition }}
                  className="object-cover transition-transform duration-300 ease-card group-hover:scale-105"
                />
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-md text-light-tertiary">Ages {AGE_LABELS[toy.ageGroup]}</span>
                <span className="inline-flex items-center gap-1 font-body text-label-sm text-light-on-surface-variant tabular-nums">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {toy.rating} · {toy.reviews} reviews
                  {toy.unitsSold > 0 && ` · ${toy.unitsSold} sold`}
                </span>
              </span>
              <span className="font-headline text-title-md text-light-on-surface transition-colors duration-200 group-hover:text-light-primary">
                {toy.name}
              </span>
              <span className="mt-auto font-headline text-title-lg tabular-nums">{formatInr(toy.pricePaise)}</span>
            </Link>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}
