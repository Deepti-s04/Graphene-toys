"use client";

import { BadgePercent, Check, Gift, Minus, Plus } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { AGE_LABELS, SAMPLE_TOYS } from "@/modules/catalog/sample-toys";
import {
  BULK_TIERS,
  GIFT_OCCASIONS,
  MAX_BULK_QTY,
  MIN_BULK_QTY,
  bulkUnitPaise,
  nextTierAfter,
  quote,
} from "@/modules/gifting/bulk";

// /gifts page body: return gifts and bulk orders. Pick an occasion (sets a typical
// quantity), pick a toy, set how many; the discount tier, bulk price, savings and unlocked
// perks update live. Prices are a preview (see src/modules/gifting/bulk.ts).

const TOYS = [...SAMPLE_TOYS].sort((a, b) => a.pricePaise - b.pricePaise);
const TOP_PERCENT = BULK_TIERS[BULK_TIERS.length - 1].percentOff;

export function GiftsExperience() {
  const reduceMotion = useReducedMotion();
  const [occasion, setOccasion] = useState<string>(GIFT_OCCASIONS[0].id);
  const [toyId, setToyId] = useState(TOYS[0].id);
  const [qty, setQty] = useState(GIFT_OCCASIONS[0].suggestedQty);

  const toy = TOYS.find((t) => t.id === toyId) ?? TOYS[0];
  const q = quote(toy.pricePaise, qty);
  const next = nextTierAfter(qty);
  const setClampedQty = (n: number) => setQty(Math.min(MAX_BULK_QTY, Math.max(MIN_BULK_QTY, Math.round(n) || MIN_BULK_QTY)));

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-light-secondary-container/40">
        <FloatingGifts />
        <div className="relative mx-auto flex max-w-7xl flex-col items-start gap-4 px-gutter-md py-section lg:px-page-margin">
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-1.5 rounded-full bg-light-secondary px-3 py-1 font-body text-label-sm text-light-on-secondary shadow-sm"
          >
            <BadgePercent className="size-3.5" aria-hidden="true" />
            Exclusive bulk offers
          </motion.p>
          <motion.h1
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="max-w-2xl font-headline text-headline-lg-mobile text-balance md:text-display-lg"
          >
            Return gifts &amp; bulk orders, for less
          </motion.h1>
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="max-w-xl font-body text-body-lg text-pretty text-light-on-surface-variant"
          >
            Ordering 10 or more of a toy? Every extra pack unlocks a bigger discount, up to {TOP_PERCENT}% off, plus
            free tags, wrapping and priority dispatch.
          </motion.p>
          <motion.a
            href="#quote"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.24, type: "spring", stiffness: 300, damping: 18 }}
            className="mt-2 inline-flex items-center gap-2 rounded-full bg-light-primary px-5 py-2.5 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container"
          >
            <Gift className="size-4" aria-hidden="true" />
            Build my gift quote
          </motion.a>
        </div>
      </section>

      {/* Discount ladder */}
      <section aria-labelledby="ladder-title" className="mx-auto max-w-7xl px-gutter-md pt-section lg:px-page-margin">
        <h2 id="ladder-title" className="mb-gutter-md font-headline text-headline-md">
          The more you gift, the more you save
        </h2>
        <TierLadder qty={qty} onPick={setQty} />
      </section>

      {/* Quote builder */}
      <section id="quote" aria-labelledby="quote-title" className="mx-auto max-w-7xl scroll-mt-24 px-gutter-md py-section lg:px-page-margin">
        <h2 id="quote-title" className="mb-gutter-sm font-headline text-headline-md">
          Build your gift quote
        </h2>

        <p className="mb-2 font-mono text-mono-md text-light-on-surface-variant">1 · What&apos;s the occasion?</p>
        <div className="mb-gutter-lg flex flex-wrap gap-2">
          {GIFT_OCCASIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={occasion === o.id}
              onClick={() => {
                setOccasion(o.id);
                setQty(o.suggestedQty);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 font-body text-label-lg transition-[background-color,translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm active:scale-95",
                occasion === o.id
                  ? "border-light-primary bg-light-primary text-light-on-primary"
                  : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface",
              )}
            >
              <span aria-hidden="true">{o.emoji}</span>
              {o.title}
            </button>
          ))}
        </div>

        <div className="grid gap-gutter-lg lg:grid-cols-[1fr_22rem]">
          <div>
            <p className="mb-2 font-mono text-mono-md text-light-on-surface-variant">2 · Pick a toy</p>
            <ul className="grid grid-cols-2 gap-gutter-sm md:grid-cols-4">
              {TOYS.map((t, i) => {
                const selected = t.id === toy.id;
                const each = bulkUnitPaise(t.pricePaise, qty);
                return (
                  <motion.li
                    key={t.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: (i % 4) * 0.06 }}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setToyId(t.id)}
                      className={cn(
                        "group relative flex w-full flex-col gap-1.5 rounded-xl border bg-light-surface-container-lowest p-2.5 text-left transition-[translate,box-shadow,border-color] duration-200 ease-card hover:-translate-y-1 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary",
                        selected ? "border-light-primary ring-2 ring-light-primary/30" : "border-light-outline-variant",
                      )}
                    >
                      {selected && (
                        <span className="absolute top-2 right-2 z-10 flex size-6 items-center justify-center rounded-full bg-light-primary text-light-on-primary shadow">
                          <Check className="size-4" aria-hidden="true" />
                        </span>
                      )}
                      <span className="relative block h-24 overflow-hidden rounded-md bg-light-surface-container-low">
                        <Image src={t.image} alt="" fill sizes="200px" style={{ objectPosition: t.imagePosition }} className="object-cover transition-transform duration-300 group-hover:scale-105" />
                      </span>
                      <span className="truncate font-headline text-label-lg">{t.name}</span>
                      <span className="font-mono text-mono-md text-light-tertiary">Ages {AGE_LABELS[t.ageGroup]}</span>
                      <span className="flex items-baseline gap-1.5 tabular-nums">
                        <span className="font-headline text-label-lg text-light-secondary">{formatInr(each)}</span>
                        {each < t.pricePaise && (
                          <span className="font-body text-label-sm text-light-on-surface-variant line-through">{formatInr(t.pricePaise)}</span>
                        )}
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </div>

          {/* Summary */}
          <aside className="flex h-fit flex-col gap-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-ambient lg:sticky lg:top-28">
            <p className="font-mono text-mono-md text-light-on-surface-variant">3 · How many?</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Five fewer"
                onClick={() => setClampedQty(qty - 5)}
                className="inline-flex size-10 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface transition-transform active:scale-90"
              >
                <Minus className="size-4" aria-hidden="true" />
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={MIN_BULK_QTY}
                max={MAX_BULK_QTY}
                value={qty}
                aria-label="Quantity"
                onChange={(e) => setQty(Number(e.target.value) || 0)}
                onBlur={() => setClampedQty(qty)}
                className="h-10 w-20 rounded-md border border-light-outline bg-light-surface px-2 text-center font-headline text-title-md tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              />
              <button
                type="button"
                aria-label="Five more"
                onClick={() => setClampedQty(qty + 5)}
                className="inline-flex size-10 items-center justify-center rounded-full bg-light-surface-container text-light-on-surface transition-transform active:scale-90"
              >
                <Plus className="size-4" aria-hidden="true" />
              </button>
              <span className="font-body text-label-sm text-light-on-surface-variant">× {toy.name}</span>
            </div>
            <input
              type="range"
              min={MIN_BULK_QTY}
              max={150}
              value={Math.min(qty, 150)}
              aria-label="Quantity slider"
              onChange={(e) => setQty(Number(e.target.value))}
              className="w-full accent-light-primary"
            />

            <AnimatePresence mode="popLayout">
              {q.tier && (
                <motion.div
                  key={q.tier.label}
                  initial={reduceMotion ? false : { scale: 0.6, rotate: -8, opacity: 0 }}
                  animate={{ scale: 1, rotate: -2, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 14 }}
                  className="w-fit rounded-md bg-light-secondary px-3 py-1 font-headline text-label-lg text-light-on-secondary uppercase shadow-sm"
                >
                  {q.tier.label} · {q.tier.percentOff}% off
                </motion.div>
              )}
            </AnimatePresence>

            <dl className="flex flex-col gap-1.5 font-body text-body-md tabular-nums">
              <div className="flex justify-between">
                <dt className="text-light-on-surface-variant">Price each</dt>
                <dd>
                  <span className="mr-1.5 text-light-on-surface-variant line-through">{formatInr(q.unitPaise)}</span>
                  <span className="font-headline">{formatInr(q.bulkUnitPaise)}</span>
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-light-on-surface-variant">Regular total</dt>
                <dd className="text-light-on-surface-variant line-through">{formatInr(q.regularTotalPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-light-outline-variant pt-2 text-title-md">
                <dt className="font-headline">Bulk total</dt>
                <motion.dd key={q.totalPaise} initial={reduceMotion ? false : { y: -6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className="font-headline">
                  {formatInr(q.totalPaise)}
                </motion.dd>
              </div>
              <div className="flex justify-between text-emerald-700">
                <dt>You save</dt>
                <dd className="font-headline">{formatInr(q.savedPaise)}</dd>
              </div>
            </dl>

            {next && (
              <div className="flex flex-col gap-1.5">
                <p className="font-body text-label-sm text-light-on-surface">
                  Add <strong>{next.minQty - qty}</strong> more for {next.percentOff}% off + {next.perk.toLowerCase()}
                </p>
                <span className="h-2 overflow-hidden rounded-full bg-light-surface-container">
                  <motion.span
                    className="block h-full rounded-full bg-light-secondary"
                    animate={{ width: `${Math.min(100, (qty / next.minQty) * 100)}%` }}
                    transition={{ type: "spring", stiffness: 200, damping: 25 }}
                  />
                </span>
              </div>
            )}

            <div>
              <p className="mb-1.5 font-headline text-label-lg">Your exclusive offers</p>
              <ul className="flex flex-col gap-1.5">
                {BULK_TIERS.map((tier) => {
                  const unlocked = qty >= tier.minQty;
                  return (
                    <li
                      key={tier.minQty}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2 py-1 font-body text-label-sm transition-[background-color,opacity] duration-300",
                        unlocked ? "bg-emerald-50 text-emerald-900" : "text-light-on-surface-variant opacity-60",
                      )}
                    >
                      <span aria-hidden="true">{tier.perkIcon}</span>
                      <span className="flex-1">{tier.perk}</span>
                      {unlocked ? <Check className="size-4 text-emerald-600" aria-label="Unlocked" /> : <span>{tier.minQty}+</span>}
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="rounded-md bg-light-surface-container-low p-3 font-body text-label-sm text-light-on-surface-variant">
              Bulk checkout is coming soon. These are preview prices: online orders are still up to 10 of each toy at
              the regular price.{" "}
              <Link href={`/shop/${toy.id}`} className="text-light-primary underline-offset-2 hover:underline">
                See {toy.name}
              </Link>
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}

/** Four tiers as rising steps; the reached ones light up. Click a step to jump to it. */
export function TierLadder({ qty, onPick, compact = false }: { qty?: number; onPick?: (qty: number) => void; compact?: boolean }) {
  const reduceMotion = useReducedMotion();
  return (
    <ol className={cn("grid grid-cols-2 items-end gap-gutter-sm md:grid-cols-4", compact && "gap-2")}>
      {BULK_TIERS.map((tier, i) => {
        const reached = qty !== undefined && qty >= tier.minQty;
        const Tag = onPick ? "button" : "div";
        return (
          <motion.li
            key={tier.minQty}
            initial={reduceMotion ? false : { opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 + i * 0.09, type: "spring", stiffness: 260, damping: 18 }}
          >
            <Tag
              {...(onPick ? { type: "button" as const, onClick: () => onPick(tier.minQty) } : {})}
              style={{ minHeight: `${(compact ? 4.5 : 7) + i * (compact ? 0.8 : 1.6)}rem` }}
              className={cn(
                "group flex w-full flex-col justify-end gap-0.5 rounded-t-xl rounded-b-md border p-3 text-left transition-[background-color,translate,box-shadow] duration-300",
                onPick && "hover:-translate-y-1 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary",
                reached
                  ? "border-light-secondary bg-light-secondary text-light-on-secondary shadow-card-hover"
                  : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface",
              )}
            >
              <span className={cn("font-headline", compact ? "text-title-lg" : "text-headline-md")}>{tier.percentOff}% off</span>
              <span className="font-body text-label-sm opacity-80">
                {tier.minQty}+ · {tier.label}
              </span>
              {!compact && (
                <span className="mt-1 font-body text-label-sm">
                  <span aria-hidden="true">{tier.perkIcon}</span> {tier.perk}
                </span>
              )}
            </Tag>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** Gift boxes, a balloon and a bow bobbing in the hero. Decorative. */
function FloatingGifts() {
  const boxes = [
    { left: "70%", top: "18%", size: "text-6xl", delay: "0s" },
    { left: "84%", top: "52%", size: "text-5xl", delay: "-1.2s" },
    { left: "62%", top: "62%", size: "text-4xl", delay: "-2.1s" },
    { left: "90%", top: "12%", size: "text-3xl", delay: "-0.6s" },
    { left: "76%", top: "78%", size: "text-3xl", delay: "-1.7s" },
  ];
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block">
      {boxes.map((b, i) => (
        <span
          key={i}
          style={{ left: b.left, top: b.top, animationDelay: b.delay }}
          className={cn("absolute inline-block drop-shadow-md motion-safe:animate-gift-bob", b.size)}
        >
          {i % 2 === 0 ? "🎁" : i === 1 ? "🎈" : "🎀"}
        </span>
      ))}
    </div>
  );
}
