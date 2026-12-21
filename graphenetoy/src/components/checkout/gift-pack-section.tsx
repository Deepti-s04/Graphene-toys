"use client";

import { Check, Gift, Minus, Plus } from "lucide-react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  defaultGiftPack,
  GIFT_GROUPS,
  GIFT_ITEM_MAX_QTY,
  GIFT_MESSAGE_MAX,
  GIFT_NOTE_MAX,
  giftBoxCount,
  giftItemLabel,
  giftPackLines,
  toGiftPackInput,
  type GiftGroup,
  type GiftOption,
  type GiftPackDraft,
} from "@/modules/checkout/gift-pack";

// "Make it a gift" at checkout (ADR-038). The shopper turns gift packing on, then sets a
// quantity for every box, bag, filler, treat and extra. Prices here are for display; the
// server prices the ids and quantities again.

export function GiftPackSection({
  options,
  value,
  onChange,
}: {
  /** What the shop sells right now (prices and stock come from the server). */
  options: readonly GiftOption[];
  value: GiftPackDraft | null;
  onChange: (next: GiftPackDraft | null) => void;
}) {
  const on = value !== null;
  const items = value ? toGiftPackInput(value).items : [];
  const lines = giftPackLines(items, options);
  const total = lines.reduce((sum, line) => sum + line.linePaise, 0);
  const boxes = giftBoxCount(items, options);

  function setQty(id: string, quantity: number) {
    if (!value) return;
    const limit = Math.min(GIFT_ITEM_MAX_QTY, options.find((o) => o.id === id)?.available ?? GIFT_ITEM_MAX_QTY);
    const clamped = Math.max(0, Math.min(limit, Math.floor(quantity) || 0));
    onChange({ ...value, quantities: { ...value.quantities, [id]: clamped } });
  }

  return (
    <section aria-labelledby="gift-title" className="flex flex-col gap-gutter-md">
      <div
        className={cn(
          "flex flex-col gap-gutter-md rounded-lg border bg-surface-container-lowest p-gutter-md motion-card-hover",
          on ? "border-primary shadow-sm" : "border-outline-variant",
        )}
      >
        <label className="flex cursor-pointer items-center gap-gutter-sm">
          <span
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-full motion-state-change",
              on ? "bg-primary text-on-primary" : "bg-primary/10 text-primary",
            )}
          >
            <Gift className={cn("size-5", on && "animate-wiggle")} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span id="gift-title" className="type-title-lg text-on-surface">
              Make it a gift
            </span>
            <span className="type-body-md text-on-surface-variant">
              We pack your toys in gift boxes with carry bags, filler, treats and a card. Choose how many of each.
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={on}
            onChange={(e) => onChange(e.target.checked ? defaultGiftPack(options) : null)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="relative h-7 w-12 shrink-0 rounded-full bg-surface-container-high motion-state-change peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-5"
          />
        </label>

        {value && (
          <div className="flex animate-pop-in flex-col gap-gutter-lg border-t border-outline-variant pt-gutter-md">
            {GIFT_GROUPS.map((group) => (
              <OptionGroup
                key={group.key}
                group={group}
                options={options.filter((o) => o.groupKey === group.key)}
                quantities={value.quantities}
                onQty={setQty}
              />
            ))}

            {boxes === 0 && (
              <p role="alert" className="rounded-md bg-error/10 px-gutter-sm py-2 type-label-lg text-error">
                Add at least one gift box, or switch gift packing off.
              </p>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="gift-message" className="type-title-md text-on-surface">
                Message {value.quantities["x-card"] ? "for the greeting card" : "on the gift tag"}{" "}
                <span className="type-label-sm font-normal text-on-surface-variant">(optional)</span>
              </label>
              <textarea
                id="gift-message"
                rows={3}
                maxLength={GIFT_MESSAGE_MAX}
                value={value.message}
                onChange={(e) => onChange({ ...value, message: e.target.value })}
                placeholder="Happy birthday! Lots of love from all of us"
                className="resize-none rounded-md border border-outline bg-surface-container-lowest px-gutter-sm py-2 type-body-md text-on-surface placeholder:text-on-surface-variant/70 focus-visible:outline-2 focus-visible:outline-primary"
              />
              <span className="self-end type-label-sm text-on-surface-variant tabular-nums">
                {value.message.length}/{GIFT_MESSAGE_MAX}
              </span>
            </div>

            {boxes > 1 && (
              <div className="flex animate-pop-in flex-col gap-1.5">
                <label htmlFor="gift-note" className="type-title-md text-on-surface">
                  How should we split things across {boxes} boxes?{" "}
                  <span className="type-label-sm font-normal text-on-surface-variant">(optional)</span>
                </label>
                <textarea
                  id="gift-note"
                  rows={2}
                  maxLength={GIFT_NOTE_MAX}
                  value={value.note}
                  onChange={(e) => onChange({ ...value, note: e.target.value })}
                  placeholder="One toy, one chocolate and a sticker sheet in each box"
                  className="resize-none rounded-md border border-outline bg-surface-container-lowest px-gutter-sm py-2 type-body-md text-on-surface placeholder:text-on-surface-variant/70 focus-visible:outline-2 focus-visible:outline-primary"
                />
                <span className="type-label-sm text-on-surface-variant">
                  Left blank, we share the toys and extras out as evenly as we can.
                </span>
              </div>
            )}

            <label className="flex cursor-pointer items-start gap-2 type-body-md text-on-surface">
              <input
                type="checkbox"
                checked={value.hidePrices}
                onChange={(e) => onChange({ ...value, hidePrices: e.target.checked })}
                className="mt-1 size-4 accent-primary"
              />
              <span>
                Hide prices in the box
                <span className="block type-label-sm text-on-surface-variant">The invoice comes to you by email instead.</span>
              </span>
            </label>

            <div className="flex flex-col gap-1 rounded-md bg-surface-container-low p-gutter-sm">
              <p className="flex items-center justify-between type-title-md text-on-surface">
                <span>Gift pack</span>
                <span key={total} className="animate-pop-in tabular-nums">
                  {formatInr(total)}
                </span>
              </p>
              <p className="type-label-sm text-on-surface-variant">
                {lines.length === 0
                  ? "Nothing chosen yet."
                  : lines.map((line) => giftItemLabel({ label: line.option.label, quantity: line.quantity })).join(" · ")}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function OptionGroup({
  group,
  options,
  quantities,
  onQty,
}: {
  group: GiftGroup;
  options: readonly GiftOption[];
  quantities: GiftPackDraft["quantities"];
  onQty: (id: string, quantity: number) => void;
}) {
  const count = options.reduce((sum, o) => sum + (quantities[o.id] ?? 0), 0);
  if (options.length === 0) return null;
  return (
    <fieldset className="flex flex-col gap-gutter-sm">
      <legend className="mb-gutter-sm flex flex-col">
        <span className="flex items-center gap-2 type-title-md text-on-surface">
          {group.title}
          {count > 0 && (
            <span key={count} className="animate-pop-in rounded-full bg-primary/10 px-2 py-0.5 type-label-sm text-primary tabular-nums">
              {count}
            </span>
          )}
        </span>
        <span className="type-label-sm text-on-surface-variant">{group.hint}</span>
      </legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((option) => (
          <OptionCard
            key={option.id}
            option={option}
            quantity={quantities[option.id] ?? 0}
            onQty={(q) => onQty(option.id, q)}
          />
        ))}
      </div>
    </fieldset>
  );
}

function OptionCard({ option, quantity, onQty }: { option: GiftOption; quantity: number; onQty: (q: number) => void }) {
  const chosen = quantity > 0;
  const soldOut = option.available === 0;
  const max = Math.min(GIFT_ITEM_MAX_QTY, option.available ?? GIFT_ITEM_MAX_QTY);
  const stepClass =
    "flex size-7 items-center justify-center rounded-full text-on-surface motion-state-change hover:bg-surface-container active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div
      className={cn(
        "relative flex flex-col gap-2 rounded-md border p-gutter-sm motion-state-change",
        chosen ? "border-primary bg-primary/5 shadow-sm" : "border-outline-variant bg-surface-container-lowest hover:border-outline",
      )}
    >
      <div className="flex items-center gap-gutter-sm">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-md bg-surface-container-low text-xl"
        >
          {option.emoji}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="type-label-lg text-on-surface">{option.label}</span>
          <span className="type-label-sm text-on-surface-variant">{option.detail}</span>
          {option.available !== null && option.available > 0 && option.available <= 5 && (
            <span className="type-label-sm text-secondary">Only {option.available} left</span>
          )}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className={cn("type-label-lg tabular-nums", option.pricePaise === 0 ? "text-tertiary" : "text-on-surface")}>
          {option.pricePaise === 0 ? "Free" : `${formatInr(option.pricePaise)} each`}
        </span>
        {chosen ? (
          <div className="flex items-center gap-0.5 rounded-full border border-outline-variant bg-surface-container-lowest p-0.5">
            <button type="button" aria-label={`Fewer ${option.label}`} onClick={() => onQty(quantity - 1)} className={stepClass}>
              <Minus className="size-3.5" aria-hidden="true" />
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={max}
              value={quantity}
              aria-label={`${option.label} quantity`}
              onChange={(e) => onQty(Number(e.target.value))}
              className="w-10 [appearance:textfield] bg-transparent text-center type-label-lg tabular-nums focus-visible:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button
              type="button"
              aria-label={`More ${option.label}`}
              disabled={quantity >= max}
              onClick={() => onQty(quantity + 1)}
              className={stepClass}
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onQty(1)}
            disabled={soldOut}
            aria-label={soldOut ? `${option.label} is sold out` : `Add ${option.label}`}
            className="inline-flex disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-outline disabled:hover:text-on-surface items-center gap-1 rounded-full border border-outline px-3 py-1 type-label-lg text-on-surface motion-state-change hover:border-primary hover:text-primary active:scale-95"
          >
            {!soldOut && <Plus className="size-3.5" aria-hidden="true" />}
            {soldOut ? "Sold out" : "Add"}
          </button>
        )}
      </div>
      {chosen && (
        <span className="absolute -top-1.5 -right-1.5 flex size-5 animate-pop-in items-center justify-center rounded-full bg-primary text-on-primary">
          <Check className="size-3" strokeWidth={3} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}
