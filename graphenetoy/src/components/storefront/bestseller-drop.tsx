"use client";

import { ExternalLink, Heart, LoaderCircle, ShoppingCart } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { amazonUrl } from "@/components/shop/buy-on-amazon";
import { ageLabel } from "@/components/shop/shop-options";
import type { StorefrontToy } from "@/modules/catalog/storefront-types";

import { useStorefront } from "./storefront-provider";


// The bestsellers scene: the header menu's glimpse and the /bestsellers hero. An "Our
// Bestsellers" ribbon drops in first and hangs, slightly tilted, from two threads at the
// top centre, with a weather tag under it. Then landing-page style toy cards fall from the
// sky and stack on the shelf around it: 4 on the shelf, the rest resting across the gaps or
// on top, never in the space under the ribbon. Each time it mounts the shelf spacing, stack
// shape, tilts, toy order and fall order are random. Behind it all, the local weather
// (weather-backdrop.tsx). Reduced motion: everything is simply shown in place.


/** Card width as % of the stage. */
const CARD_W = 22;
/** Card height in px (fixed, so stacking is simple maths). */
const CARD_HEIGHT = 208;
/** Each row sits this far down into the one below, like boxes settling. */
const STACK_OVERLAP = 18;
/** Top-row cards stay out of this band (stage %) so they never hit the hanging ribbon. */
const RIBBON_CLEAR = { from: 22, to: 78 };
/** One card's fall + bounce. The whole pile lands in about 1.5s. */
const FALL_SECONDS = 0.6;
/** Cards start falling once the ribbon is up. */
const CARDS_START = 0.3;

type Slot = { level: number; center: number };

type Drop = Slot & {
  toy: StorefrontToy;
  delay: number;
  tilt: number;
  spin: number;
  jitter: number;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
/** Keeps a card's whole width inside the stage. */
const inStage = (center: number) => clamp(center, CARD_W / 2, 100 - CARD_W / 2);

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Pushes a top-row card sideways, out from under the ribbon. */
function clearOfRibbon(center: number): number {
  if (center <= RIBBON_CLEAR.from || center >= RIBBON_CLEAR.to) return center;
  return center < 50 ? RIBBON_CLEAR.from - random(0, 3) : RIBBON_CLEAR.to + random(0, 3);
}

/** A random 8-card stack: shelf row with random spacing, then one of a few shapes above. */
function planSlots(): Slot[] {
  // Shelf: 4 cards, the spare width shared out as random gaps.
  const weights = Array.from({ length: 5 }, () => random(0.2, 1));
  const spare = 100 - 4 * CARD_W;
  const total = weights.reduce((sum, w) => sum + w, 0);
  const shelf: number[] = [];
  let x = 0;
  for (let i = 0; i < 4; i++) {
    x += (weights[i] / total) * spare;
    shelf.push(x + CARD_W / 2);
    x += CARD_W;
  }
  const between = (a: number, b: number) => (a + b) / 2 + random(-1.5, 1.5);
  const gaps = [between(shelf[0], shelf[1]), between(shelf[1], shelf[2]), between(shelf[2], shelf[3])];

  const shape = pick(["pyramid", "towers", "staircase"] as const);
  let middle: number[];
  let top: number[];
  if (shape === "pyramid") {
    // 4 · 3 · 1, the single top card off to one side of the ribbon.
    middle = gaps;
    top = [clearOfRibbon(pick([gaps[0], gaps[2]]) + random(-3, 3))];
  } else if (shape === "towers") {
    // 4 · 2 · 2: two little towers either side, open space under the ribbon.
    middle = [gaps[0], gaps[2]];
    top = middle.map((c) => clearOfRibbon(c + random(-4, 4)));
  } else {
    // 4 · 3 · 1 leaning one way: middle row shifted, top card at the high end.
    const lean = pick([-1, 1]);
    middle = gaps.map((c) => c + lean * random(1, 3));
    top = [clearOfRibbon((lean < 0 ? middle[0] : middle[2]) + lean * random(1, 4))];
  }

  return [
    ...shelf.map((center) => ({ level: 0, center })),
    ...middle.map((center) => ({ level: 1, center: inStage(center) })),
    ...top.map((center) => ({ level: 2, center: inStage(center) })),
  ];
}

function planDrops(toys: StorefrontToy[]): Drop[] {
  const slots = planSlots();
  const picks = shuffle(toys).slice(0, slots.length);

  // Random order inside each row; rows drop bottom first, so nothing lands on thin air.
  let clock = CARDS_START;
  const drops: Drop[] = [];
  for (const level of [0, 1, 2]) {
    for (const slot of shuffle(slots.filter((s) => s.level === level))) {
      drops.push({
        ...slot,
        toy: picks[drops.length],
        delay: clock,
        tilt: random(-3.5, 3.5),
        spin: random(-25, 25),
        jitter: random(-6, 6),
      });
      clock += random(0.05, 0.09);
    }
    // Small pause so a row has landed before the next row reaches it (both fall equally fast).
    clock += 0.1;
  }
  return drops;
}

export function BestsellerDrop({
  toys,
  onNavigate,
  variant = "glimpse",
}: {
  toys: StorefrontToy[];
  onNavigate?: () => void;
  /** "glimpse": header menu preview. "page": the /bestsellers hero, a bit taller and busier. */
  variant?: "glimpse" | "page";
}) {
  // Only ever rendered in the browser (hover menu, or keyed after mount on the page), so
  // random is safe here.
  const [drops] = useState(() => planDrops(toys));
  const reduceMotion = useReducedMotion();
  const page = variant === "page";

  return (
    // Tall enough for 3 rows plus the hanging ribbon; scrolls on short screens.
    <div
      className={cn(
        "relative overflow-hidden rounded-xl",
        page ? "h-[min(44rem,calc(100dvh-8rem))] min-h-[40rem]" : "h-[min(40rem,calc(100dvh-10rem))] min-h-[38rem]",
      )}
    >

      <ConfettiPuffs />
      <HangingRibbon />

      {/* The shelf the boxes land on. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-3 rounded-full bg-slate-300 shadow-[0_-1px_0_rgb(255_255_255/0.6)_inset]"
      />

      <ul aria-label="Bestsellers" className="absolute inset-x-0 top-0 bottom-3">
        {drops.map((drop, i) => (
          <motion.li
            key={drop.toy.id}
            className="absolute px-2"
            style={{
              left: `${drop.center - CARD_W / 2}%`,
              width: `${CARD_W}%`,
              bottom: drop.level * (CARD_HEIGHT - STACK_OVERLAP),
              zIndex: i + 1,
              x: drop.jitter,
              transformOrigin: "50% 100%",
            }}
            initial={reduceMotion ? false : { y: "-120vh", rotate: drop.spin }}
            animate={
              reduceMotion
                ? { y: 0, rotate: drop.tilt }
                : {
                    // Falls (speeding up), hits, bounces twice and settles.
                    y: ["-120vh", "0vh", "-42px", "0px", "-12px", "0px"],
                    rotate: [drop.spin, drop.tilt, drop.tilt * 0.6, drop.tilt, drop.tilt, drop.tilt],
                    scaleY: [1, 1, 0.94, 1.01, 0.99, 1],
                  }
            }
            transition={{
              delay: drop.delay,
              // A touch longer than the fall alone, so the higher bounce has time to read.
              duration: FALL_SECONDS + 0.15,
              times: [0, 0.48, 0.66, 0.8, 0.91, 1],
              ease: ["easeIn", "easeOut", "easeIn", "easeOut", "easeIn"],
            }}
          >
            {/* Hover: a playful wiggle on top of the lift. */}
            <motion.div whileHover={reduceMotion ? undefined : { rotate: [0, -2, 2, -1, 0], transition: { duration: 0.4 } }}>
              <DropCard toy={drop.toy} onNavigate={onNavigate} />
            </motion.div>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/**
 * "Our Bestsellers" ribbon hanging from two threads at the top centre. Drops in on a spring,
 * then sways.
 */
export function HangingRibbon() {
  // Tilt: a few degrees either way, never flat.
  const [ribbonTilt] = useState(() => pick([-1, 1]) * random(2, 4));
  const reduceMotion = useReducedMotion();
  return (
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center">
        <motion.div
          className="origin-top"
          initial={reduceMotion ? false : { y: -240, rotate: ribbonTilt * 3 }}
          animate={{ y: 0, rotate: ribbonTilt }}
          transition={
            reduceMotion ? { duration: 0 } : { delay: 0.05, type: "spring", stiffness: 380, damping: 13, mass: 0.7 }
          }
        >
          <div className="flex origin-top flex-col items-center motion-safe:animate-hang-sway [animation-delay:0.9s]">
            {/* Two threads from the top edge to the ribbon, with a pin and a knot each. */}
            <div aria-hidden="true" className="flex w-full justify-between px-[16%]">
              {[0, 1].map((thread) => (
                <span key={thread} className="flex flex-col items-center">
                  <span className="size-2 rounded-full bg-light-outline shadow-sm" />
                  <span className="h-14 w-0.5 rounded-full bg-light-on-surface-variant/70" />
                  <span className="-mb-1 size-1.5 rounded-full bg-light-on-surface-variant" />
                </span>
              ))}
            </div>
            <div className="relative">
              <p className="relative bg-light-secondary px-9 py-3 font-headline text-title-lg tracking-wide whitespace-nowrap text-light-on-secondary uppercase shadow-card-hover [clip-path:polygon(0_0,100%_0,calc(100%-14px)_50%,100%_100%,0_100%,14px_50%)]">
                {/* Marquee bulbs: yellow dots along the top and bottom edges, twinkling in turn. */}
                {(["top-1", "bottom-1"] as const).map((edge) => (
                  <span key={edge} aria-hidden="true" className={cn("absolute inset-x-6 flex justify-between", edge)}>
                    {Array.from({ length: 11 }, (_, i) => (
                      <span
                        key={i}
                        className="size-1.5 rounded-full bg-amber-300 shadow-[0_0_4px_rgb(252_211_77/0.9)] motion-safe:animate-[bulb-twinkle_1.2s_ease-in-out_infinite]"
                        style={{ animationDelay: `${(i % 2) * 0.6}s` }}
                      />
                    ))}
                  </span>
                ))}
                Our Bestsellers
              </p>
            </div>
          </div>
        </motion.div>
      </div>
  );
}

/** Soft pastels: coral, butter, mint, periwinkle, lilac, peach. */
const CONFETTI_COLOURS = ["#ffb4a2", "#ffe29a", "#b5ead7", "#c7ceea", "#e2c2ff", "#ffdac1"];
const CONFETTI_SHAPES = ["circle", "triangle", "squiggle", "diamond", "ribbon"] as const;
type ConfettiShape = (typeof CONFETTI_SHAPES)[number];

/** One confetti bit: dots, triangles, diamonds, curly streamers and flat ribbons. */
function ConfettiBit({ shape, size, colour }: { shape: ConfettiShape; size: number; colour: string }) {
  switch (shape) {
    case "circle":
      return <span className="block rounded-full" style={{ width: size * 0.7, height: size * 0.7, backgroundColor: colour }} />;
    case "triangle":
      return (
        <span
          className="block [clip-path:polygon(50%_0,100%_100%,0_100%)]"
          style={{ width: size, height: size * 0.9, backgroundColor: colour }}
        />
      );
    case "diamond":
      return <span className="block rotate-45 rounded-[2px]" style={{ width: size * 0.65, height: size * 0.65, backgroundColor: colour }} />;
    case "squiggle":
      return (
        <svg width={size * 1.6} height={size * 0.8} viewBox="0 0 24 12" fill="none" className="block">
          <path d="M1 6 Q4 0 7 6 T13 6 T19 6 T23 6" stroke={colour} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    default:
      return <span className="block rounded-[2px]" style={{ width: size * 1.3, height: size * 0.4, backgroundColor: colour }} />;
  }
}

/**
 * Soft confetti puffs in the scene's background: a few spots, each popping a scatter of
 * pastel bits now and then, at different times. Placed randomly per visit (this scene only
 * renders in the browser). Meant to be noticed only out of the corner of the eye.
 */
function ConfettiPuffs() {
  const [puffs] = useState(() =>
    Array.from({ length: 7 }, (_, p) => ({
      left: random(5, 95),
      top: random(8, 78),
      period: random(6, 9),
      delay: random(0.8, 7) + p * 0.4,
      bits: Array.from({ length: 14 }, (_, i) => {
        const angle = random(0, Math.PI * 2);
        const distance = random(90, 240);
        return {
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance * 0.8 - 30,
          size: random(10, 16),
          shape: CONFETTI_SHAPES[(p * 3 + i) % CONFETTI_SHAPES.length],
          colour: CONFETTI_COLOURS[(p + i) % CONFETTI_COLOURS.length],
        };
      }),
    })),
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 motion-reduce:hidden">
      {puffs.map((puff, p) => (
        <span key={p} className="absolute" style={{ left: `${puff.left}%`, top: `${puff.top}%` }}>
          {puff.bits.map((bit, i) => (
            <span
              key={i}
              className="absolute opacity-0"
              style={
                {
                  "--dx": `${bit.dx}px`,
                  "--dy": `${bit.dy}px`,
                  animation: `popper-burst ${puff.period}s ease-out ${puff.delay + i * 0.03}s infinite`,
                } as React.CSSProperties
              }
            >
              <ConfettiBit shape={bit.shape} size={bit.size} colour={bit.colour} />
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}

/** Small version of the landing page's product card, with Add to cart and Buy on Amazon.
 *  The name is a stretched link (whole card opens the toy); the buttons sit above it. */
function DropCard({ toy, onNavigate }: { toy: StorefrontToy; onNavigate?: () => void }) {
  const { addToBag, wishlist, toggleWishlist } = useStorefront();
  const [adding, startAdding] = useTransition();
  const saved = wishlist.has(toy.id);

  return (
    <article
      style={{ height: CARD_HEIGHT }}
      className="group relative flex flex-col gap-1.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3 shadow-ambient transition-[translate,box-shadow] duration-200 ease-card hover:-translate-y-1.5 hover:shadow-card-hover"
    >
      <span className="relative block h-20 w-full shrink-0 overflow-hidden rounded-md bg-light-surface-container-low">
        <Image
          src={toy.image}
          alt=""
          fill
          sizes="200px"
          className="object-cover transition-transform duration-200 ease-card group-hover:scale-105"
        />
        {/* Same favourites heart as the landing page's Curated toys cards. */}
        <button
          type="button"
          onClick={() => toggleWishlist(toy.id)}
          aria-label={saved ? `Remove ${toy.name} from saved` : `Save ${toy.name} to wishlist`}
          aria-pressed={saved}
          className={cn(
            "absolute top-1.5 right-1.5 z-10 flex size-7 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest/90 transition-transform duration-[120ms] hover:text-light-secondary active:scale-125",
            saved ? "text-light-secondary" : "text-light-on-surface-variant",
          )}
        >
          <Heart className="size-4" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        </button>
      </span>
      <span className="flex items-center justify-between gap-2">
        <span className="font-mono text-mono-md text-light-tertiary">{ageLabel(toy.ageMin, toy.ageMax)}</span>
        {toy.rating && (
          <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
            {toy.rating} ★ ({toy.reviews})
          </span>
        )}
      </span>
      <h3 className="line-clamp-1 font-headline text-label-lg text-light-on-surface transition-colors duration-200 group-hover:text-light-primary">
        <Link
          href={`/shop/${toy.id}`}
          onClick={onNavigate}
          className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-light-primary"
        >
          {toy.name}
        </Link>
      </h3>
      <div className="mt-auto flex items-center gap-1.5">
        <span className="mr-auto font-headline text-title-md text-light-on-surface tabular-nums">
          {formatInr(toy.pricePaise)}
        </span>
        <button
          type="button"
          onClick={() => startAdding(async () => {
            await addToBag(toy.id);
          })}
          disabled={adding}
          aria-busy={adding || undefined}
          aria-label={`Add ${toy.name} to cart`}
          title="Add to cart"
          className="xmas-cta relative z-10 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-light-primary text-light-on-primary shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-90 disabled:opacity-70"
        >
          {adding ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <ShoppingCart className="size-4" aria-hidden="true" />}
        </button>
        <a
          href={amazonUrl(toy.name)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Buy ${toy.name} on Amazon (opens in a new tab)`}
          className="relative z-10 inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 font-body text-label-sm font-semibold text-neutral-900 shadow-sm transition-[translate,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-neutral-50 hover:shadow-md active:scale-95"
        >
          Amazon
          <ExternalLink className="size-3.5 text-amber-600" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
