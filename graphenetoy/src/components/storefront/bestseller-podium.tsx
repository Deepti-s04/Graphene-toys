"use client";

import { Crown } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { SampleToy } from "@/modules/catalog/sample-toys";


// Bestsellers mega menu: a winners' podium for the top three. The steps rise, the toys pop
// up onto them (3rd, then 2nd, then 1st with a crown and a confetti burst). The rest of the
// bestsellers are ordinary menu tiles (nav-mega-menu.tsx). Reduced motion: shown in place.

/** Podium order left to right: 2nd, 1st, 3rd. */
const STEPS = [
  { rank: 2, height: "h-20", block: "bg-slate-200 text-slate-700", delay: 0.45 },
  { rank: 1, height: "h-28", block: "bg-amber-300 text-amber-900", delay: 0.7 },
  { rank: 3, height: "h-14", block: "bg-orange-200 text-orange-800", delay: 0.25 },
] as const;

const CONFETTI_COLOURS = ["bg-light-secondary", "bg-amber-400", "bg-light-primary", "bg-emerald-400", "bg-rose-300"];

const random = (min: number, max: number) => min + Math.random() * (max - min);

export function BestsellerPodium({ toys, onNavigate }: { toys: SampleToy[]; onNavigate: () => void }) {
  const reduceMotion = useReducedMotion();
  // Browser-only (opens on hover), so random is fine.
  const [confetti] = useState(() =>
    Array.from({ length: 22 }, (_, i) => ({
      angle: random(-160, -20),
      distance: random(70, 150),
      size: random(5, 9),
      spin: random(-360, 360),
      colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
    })),
  );
  const top = toys.slice(0, 3);

  return (
    // Room above the cards for the crown and confetti.
    <div className="relative pt-8">
      {/* The podium. */}
      <div className="flex items-end justify-center gap-2">
        {STEPS.map((step) => {
          const toy = top[step.rank - 1];
          if (!toy) return null;
          const winner = step.rank === 1;
          return (
            // Up to 176px each; on phones a third of the width so all three fit.
            <div key={step.rank} className="relative flex w-1/3 max-w-44 flex-col items-center">
              {/* Toy card pops up from behind its step. */}
              <motion.div
                className="relative z-10 w-full px-1"
                initial={reduceMotion ? false : { y: 140, scale: 0.6, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                transition={{ delay: step.delay, type: "spring", stiffness: 320, damping: 15 }}
              >
                {winner && (
                  <motion.span
                    aria-hidden="true"
                    className="absolute -top-5 left-1/2 z-20 -translate-x-1/2 text-amber-500 drop-shadow"
                    initial={reduceMotion ? false : { y: -30, rotate: -30, opacity: 0 }}
                    animate={{ y: 0, rotate: [-30, 12, -6, 0], opacity: 1 }}
                    transition={{ delay: step.delay + 0.35, duration: 0.6 }}
                  >
                    <Crown className="size-8 fill-amber-300" />
                  </motion.span>
                )}
                <Link
                  href={`/shop/${toy.id}`}
                  onClick={onNavigate}
                  className={cn(
                    "group flex flex-col gap-1.5 rounded-xl border bg-light-surface-container-lowest p-2.5 shadow-ambient transition-[translate,box-shadow] duration-200 ease-card hover:-translate-y-1.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary",
                    winner ? "border-amber-300 ring-2 ring-amber-200" : "border-light-outline-variant",
                  )}
                >
                  <span className="relative block h-24 overflow-hidden rounded-md bg-light-surface-container-low">
                    <Image
                      src={toy.image}
                      alt=""
                      fill
                      sizes="176px"
                      style={{ objectPosition: toy.imagePosition }}
                      className="object-cover transition-transform duration-200 ease-card group-hover:scale-105"
                    />
                  </span>
                  <span className="truncate font-headline text-label-lg text-light-on-surface group-hover:text-light-primary">
                    {toy.name}
                  </span>
                  <span className="flex items-center justify-between font-body text-label-sm text-light-on-surface-variant">
                    <span className="font-headline text-label-lg text-light-on-surface tabular-nums">{formatInr(toy.pricePaise)}</span>
                    <span className="tabular-nums">{toy.rating} ★</span>
                  </span>
                </Link>

                {/* Confetti burst for the winner. */}
                {winner && !reduceMotion && (
                  <span aria-hidden="true" className="pointer-events-none absolute top-1/3 left-1/2">
                    {confetti.map((bit, i) => {
                      const rad = (bit.angle * Math.PI) / 180;
                      return (
                        <motion.span
                          key={i}
                          className={cn("absolute rounded-[2px]", bit.colour)}
                          style={{ width: bit.size, height: bit.size * 0.5 }}
                          initial={{ x: 0, y: 0, opacity: 0, rotate: 0 }}
                          animate={{
                            x: Math.cos(rad) * bit.distance,
                            y: [0, Math.sin(rad) * bit.distance, Math.sin(rad) * bit.distance + 60],
                            opacity: [0, 1, 0],
                            rotate: bit.spin,
                          }}
                          transition={{ delay: step.delay + 0.3, duration: 1.3, ease: "easeOut" }}
                        />
                      );
                    })}
                  </span>
                )}
              </motion.div>

              {/* The step itself rises from the floor. */}
              <motion.div
                className={cn(
                  "-mt-2 flex w-full items-start justify-center rounded-t-lg pt-3 font-headline text-headline-md shadow-inner",
                  step.height,
                  step.block,
                )}
                style={{ transformOrigin: "50% 100%" }}
                initial={reduceMotion ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: step.delay - 0.15, duration: 0.35, ease: [0.2, 0, 0, 1] }}
              >
                {step.rank}
              </motion.div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
