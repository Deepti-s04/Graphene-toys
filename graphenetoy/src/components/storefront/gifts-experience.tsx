"use client";

import { BadgePercent, Check, Gift, LoaderCircle, Minus, Plus, ShoppingBag, X, Zap } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { BuyOnAmazon } from "@/components/shop/buy-on-amazon";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { MAX_LINE_QTY } from "@/modules/catalog/constants";
import { AGE_LABELS, SAMPLE_TOYS } from "@/modules/catalog/sample-toys";
import { priceOrder } from "@/modules/checkout/pricing";
import { BULK_TIERS, GIFT_OCCASIONS, MIN_BULK_QTY, bulkUnitPaise, nextTierAfter } from "@/modules/gifting/bulk";

import { useStorefront } from "./storefront-provider";

// /gifts page body: return gifts and bulk orders. Pick an occasion (sets a typical total),
// pick one or more toys and how many of each; the tier comes from the total number of toys
// (any mix), and the bulk price, savings and perks update live. "Bulk checkout" puts the
// mix in the bag and opens /checkout, where the server applies the same tiers (ADR-035).

const TOYS = [...SAMPLE_TOYS].sort((a, b) => a.pricePaise - b.pricePaise);
const TOP_PERCENT = BULK_TIERS[BULK_TIERS.length - 1].percentOff;

type Picks = Record<string, number>;

const clampQty = (n: number) => Math.min(MAX_LINE_QTY, Math.max(1, Math.round(n) || 1));

/** Splits `total` across the picked toys as evenly as possible (first toys get the remainder). */
function spread(ids: string[], total: number): Picks {
  if (ids.length === 0) return {};
  const base = Math.floor(total / ids.length);
  const extra = total % ids.length;
  return Object.fromEntries(ids.map((id, i) => [id, clampQty(base + (i < extra ? 1 : 0))]));
}

export function GiftsExperience() {
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const { addToBag, showToast, openBag } = useStorefront();
  const [occasion, setOccasion] = useState<string>(GIFT_OCCASIONS[0].id);
  const [picks, setPicks] = useState<Picks>({ [TOYS[0].id]: GIFT_OCCASIONS[0].suggestedQty });
  const [adding, startAdding] = useTransition();

  const picked = TOYS.filter((t) => picks[t.id]);
  const ids = picked.map((t) => t.id);
  const total = picked.reduce((sum, t) => sum + picks[t.id], 0);
  // Same function the server prices the order with, so these numbers match checkout.
  const totals = priceOrder(
    picked.map((t) => ({ unitPricePaise: t.pricePaise, quantity: picks[t.id] })),
    null,
  );
  const next = nextTierAfter(total);
  const setTotal = (n: number) => setPicks(spread(ids.length ? ids : [TOYS[0].id], n));
  const setQty = (id: string, n: number) => setPicks((p) => ({ ...p, [id]: clampQty(n) }));
  const toggle = (id: string) =>
    setPicks((p) => {
      if (p[id]) {
        const rest = { ...p };
        delete rest[id];
        return rest;
      }
      return { ...p, [id]: MIN_BULK_QTY };
    });

  function addAll(thenCheckout: boolean) {
    startAdding(async () => {
      let added = 0;
      for (const t of picked) {
        if (await addToBag(t.id, { quantity: picks[t.id], openBag: false, silent: true })) added += picks[t.id];
      }
      if (added === 0) return;
      showToast(`Added ${added} toys to your bag`);
      if (thenCheckout) router.push("/checkout");
      else openBag();
    });
  }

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
            Ordering 10 or more toys? Mix as many different toys as you like: every extra pack unlocks a bigger
            discount, up to {TOP_PERCENT}% off, plus free shipping, tags, wrapping and priority dispatch.
          </motion.p>
          <motion.a
            href="#quote"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.24, type: "spring", stiffness: 300, damping: 18 }}
            className="xmas-cta mt-2 inline-flex items-center gap-2 rounded-full bg-light-primary px-5 py-2.5 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container"
          >
            <Gift className="size-4" aria-hidden="true" />
            Build my gift order
          </motion.a>
        </div>
      </section>

      {/* Discount ladder */}
      <section aria-labelledby="ladder-title" className="mx-auto max-w-7xl px-gutter-md pt-section lg:px-page-margin">
        <h2 id="ladder-title" className="mb-gutter-md font-headline text-headline-md">
          The more you gift, the more you save
        </h2>
        <TierLadder qty={total} onPick={setTotal} />
      </section>

      {/* Order builder */}
      <section id="quote" aria-labelledby="quote-title" className="mx-auto max-w-7xl scroll-mt-24 px-gutter-md py-section lg:px-page-margin">
        <h2 id="quote-title" className="mb-gutter-sm font-headline text-headline-md">
          Build your gift order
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
                setTotal(o.suggestedQty);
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

        <div className="grid gap-gutter-lg lg:grid-cols-[1fr_24rem]">
          <div>
            <p className="mb-2 font-mono text-mono-md text-light-on-surface-variant">
              2 · Pick your toys (as many as you like) and how many of each
            </p>
            <ul className="grid grid-cols-2 gap-gutter-sm md:grid-cols-3 xl:grid-cols-4">
              {TOYS.map((t, i) => {
                const qty = picks[t.id] ?? 0;
                const selected = qty > 0;
                const each = bulkUnitPaise(t.pricePaise, Math.max(total, 1));
                return (
                  <motion.li
                    key={t.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: (i % 4) * 0.06 }}
                    className={cn(
                      "flex h-full flex-col gap-2 rounded-xl border bg-light-surface-container-lowest p-2.5 transition-[translate,box-shadow,border-color] duration-200 ease-card hover:-translate-y-1 hover:shadow-card-hover",
                      selected ? "border-light-primary ring-2 ring-light-primary/30" : "border-light-outline-variant",
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-label={selected ? `Remove ${t.name} from the gift order` : `Add ${t.name} to the gift order`}
                      onClick={() => toggle(t.id)}
                      className="group relative flex w-full flex-col gap-1.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <span
                        className={cn(
                          "absolute top-2 right-2 z-10 flex size-6 items-center justify-center rounded-full shadow transition-colors",
                          selected
                            ? "bg-light-primary text-light-on-primary"
                            : "border border-light-outline-variant bg-light-surface-container-lowest/90 text-light-on-surface-variant",
                        )}
                      >
                        {selected ? <Check className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
                      </span>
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
                        <span className="font-body text-label-sm text-light-on-surface-variant">each</span>
                      </span>
                    </button>

                    <div className="mt-auto flex flex-col gap-2">
                      {selected ? (
                        <QtyStepper name={t.name} qty={qty} onChange={(n) => setQty(t.id, n)} />
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggle(t.id)}
                          className="xmas-cta inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-light-primary px-3 font-body text-label-lg text-light-on-primary shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95"
                        >
                          <Plus className="size-4" aria-hidden="true" />
                          Add to gift order
                        </button>
                      )}
                      <BuyOnAmazon name={t.name} size="sm" />
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          </div>

          {/* Summary */}
          <aside className="flex h-fit flex-col gap-4 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-ambient lg:sticky lg:top-28">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-mono text-mono-md text-light-on-surface-variant">3 · Your gift order</p>
              <p className="font-headline text-title-md tabular-nums">
                {total} {total === 1 ? "toy" : "toys"}
              </p>
            </div>

            {picked.length === 0 ? (
              <p className="rounded-md bg-light-surface-container-low p-3 font-body text-body-md text-light-on-surface-variant">
                Pick one or more toys to start.
              </p>
            ) : (
              <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
                {picked.map((t) => (
                  <li key={t.id} className="flex items-center gap-2.5">
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-md bg-light-surface-container-low">
                      <Image src={t.image} alt="" fill sizes="40px" style={{ objectPosition: t.imagePosition }} className="object-cover" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-body text-label-lg">{t.name}</span>
                      <span className="font-body text-label-sm text-light-on-surface-variant tabular-nums">
                        {picks[t.id]} × {formatInr(bulkUnitPaise(t.pricePaise, total))}
                      </span>
                    </span>
                    <QtyStepper name={t.name} qty={picks[t.id]} onChange={(n) => setQty(t.id, n)} compact />
                    <button
                      type="button"
                      onClick={() => toggle(t.id)}
                      aria-label={`Remove ${t.name}`}
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-light-on-surface-variant transition-colors hover:bg-light-surface-container hover:text-light-primary"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <AnimatePresence mode="popLayout">
              {totals.bulkTier && (
                <motion.div
                  key={totals.bulkTier.label}
                  initial={reduceMotion ? false : { scale: 0.6, rotate: -8, opacity: 0 }}
                  animate={{ scale: 1, rotate: -2, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 14 }}
                  className="w-fit rounded-md bg-light-secondary px-3 py-1 font-headline text-label-lg text-light-on-secondary uppercase shadow-sm"
                >
                  {totals.bulkTier.label} · {totals.bulkTier.percentOff}% off
                </motion.div>
              )}
            </AnimatePresence>

            <dl className="flex flex-col gap-1.5 font-body text-body-md tabular-nums">
              <div className="flex justify-between">
                <dt className="text-light-on-surface-variant">Regular total</dt>
                <dd className={cn("text-light-on-surface-variant", totals.discountPaise > 0 && "line-through")}>
                  {formatInr(totals.subtotalPaise)}
                </dd>
              </div>
              {totals.discountPaise > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Bulk discount</dt>
                  <dd className="font-headline">−{formatInr(totals.discountPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-light-on-surface-variant">Shipping</dt>
                <dd>{totals.shippingPaise === 0 ? "Free" : formatInr(totals.shippingPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-light-outline-variant pt-2 text-title-md">
                <dt className="font-headline">Total</dt>
                <motion.dd key={totals.totalPaise} initial={reduceMotion ? false : { y: -6, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className="font-headline">
                  {formatInr(totals.totalPaise)}
                </motion.dd>
              </div>
            </dl>

            {next && (
              <div className="flex flex-col gap-1.5">
                <p className="font-body text-label-sm text-light-on-surface">
                  Add <strong>{next.minQty - total}</strong> more {next.minQty - total === 1 ? "toy" : "toys"} for {next.percentOff}% off +{" "}
                  {next.perk.toLowerCase()}
                </p>
                <span className="h-2 overflow-hidden rounded-full bg-light-surface-container">
                  <motion.span
                    className="block h-full rounded-full bg-light-secondary"
                    animate={{ width: `${Math.min(100, (total / next.minQty) * 100)}%` }}
                    transition={{ type: "spring", stiffness: 200, damping: 25 }}
                  />
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={picked.length === 0 || adding}
                onClick={() => addAll(true)}
                className="xmas-cta inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-light-primary px-5 font-body text-label-lg font-bold text-light-on-primary shadow-md transition-[translate,box-shadow] duration-200 enabled:hover:-translate-y-0.5 enabled:hover:shadow-lg enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-light-surface-container disabled:text-light-on-surface-variant disabled:shadow-none"
              >
                {adding ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Zap className="size-5" aria-hidden="true" />}
                Bulk checkout · {formatInr(totals.totalPaise)}
              </button>
              <button
                type="button"
                disabled={picked.length === 0 || adding}
                onClick={() => addAll(false)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-light-primary px-5 font-body text-label-lg text-light-primary transition-[background-color,translate] duration-200 enabled:hover:-translate-y-0.5 enabled:hover:bg-light-primary/10 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingBag className="size-4" aria-hidden="true" />
                Add all to bag
              </button>
            </div>

            <div>
              <p className="mb-1.5 font-headline text-label-lg">Your exclusive offers</p>
              <ul className="flex flex-col gap-1.5">
                {BULK_TIERS.map((tier) => {
                  const unlocked = total >= tier.minQty;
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
              Bulk prices apply automatically at checkout whenever your bag has 10 or more toys, in any mix. Quantities
              are limited by stock.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}

/** − qty + for one toy in the gift order. Type a number, or step by 1. */
function QtyStepper({
  name,
  qty,
  onChange,
  compact = false,
}: {
  name: string;
  qty: number;
  onChange: (qty: number) => void;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const step = "inline-flex shrink-0 items-center justify-center rounded-full text-light-primary transition-[background-color,scale] hover:bg-light-primary/10 active:scale-90 disabled:opacity-35";
  return (
    <div
      role="group"
      aria-label={`${name} quantity`}
      className={cn(
        "flex items-center justify-between rounded-full border-2 border-light-primary bg-light-primary/5",
        compact ? "h-8 w-[6.5rem] shrink-0 px-0.5" : "h-9 w-full px-1",
      )}
    >
      <button type="button" aria-label={`One fewer ${name}`} disabled={qty <= 1} onClick={() => onChange(qty - 1)} className={cn(step, compact ? "size-6" : "size-7")}>
        <Minus className="size-3.5" aria-hidden="true" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_LINE_QTY}
        aria-label={`How many ${name}`}
        value={draft ?? qty}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null) onChange(Number(draft));
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="w-12 [appearance:textfield] bg-transparent text-center font-headline text-label-lg tabular-nums focus-visible:outline-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button type="button" aria-label={`One more ${name}`} disabled={qty >= MAX_LINE_QTY} onClick={() => onChange(qty + 1)} className={cn(step, compact ? "size-6" : "size-7")}>
        <Plus className="size-3.5" aria-hidden="true" />
      </button>
    </div>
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
