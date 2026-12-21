"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Check, ChevronDown, LoaderCircle, Tag, X } from "lucide-react";

import { applyCouponAction, listOffersAction } from "@/app/(store)/checkout/coupon-actions";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { couponStaysOnError } from "@/modules/coupons/rules";
import type { AppliedCoupon, Offer } from "@/modules/coupons/types";

type BagLine = { variantId: string; quantity: number };

/**
 * "Offers & coupons" on the checkout summary (ADR-040): type a code, or tap one of the
 * offers listed for this bag. Display only: the server checks the code again when the
 * order is placed and works out the discount itself.
 */
export function CouponBox({
  items,
  applied,
  onChange,
  disabled,
}: {
  items: BagLine[];
  applied: AppliedCoupon | null;
  onChange: (coupon: AppliedCoupon | null) => void;
  disabled?: boolean;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [open, setOpen] = useState(false);

  // Changes whenever the bag does, so offers and the applied discount stay current.
  const bagKey = items.map((item) => `${item.variantId}:${item.quantity}`).sort().join(",");
  const bag = useEffectEvent(() => items);
  const current = useEffectEvent(() => applied);
  const update = useEffectEvent(onChange);

  useEffect(() => {
    if (!bagKey) return;
    let cancelled = false;
    // Wait a moment, so a run of quantity clicks makes one check and not one per click.
    const timer = setTimeout(() => {
      void (async () => {
        const result = await listOffersAction({ items: bag() });
        if (!cancelled && result.ok) setOffers(result.data);
        const active = current();
        if (active) {
          const check = await applyCouponAction({ code: active.code, items: bag() });
          if (cancelled) return;
          if (check.ok) {
            if (check.data.discountPaise !== active.discountPaise) update(check.data);
          } else if (!couponStaysOnError(check.code)) {
            update(null);
            setError(`${active.code} was removed: ${check.message}`);
          }
          // Otherwise (too many requests, or a temporary problem) the coupon stays: placing the
          // order checks it again on the server, so a wrong guess here can't cost anyone money.
        }
      })();
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bagKey]);

  async function apply(raw: string) {
    const value = raw.trim();
    if (!value || busy || disabled) return;
    setBusy(true);
    setError(null);
    const result = await applyCouponAction({ code: value, items });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setCode("");
    setOpen(false);
    onChange(result.data);
  }

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-gutter-sm rounded-md bg-tertiary-container/40 px-gutter-sm py-2.5">
        <p className="flex min-w-0 items-center gap-2 type-label-lg text-on-surface">
          <Check className="size-4 shrink-0 text-tertiary" aria-hidden="true" />
          <span className="truncate">
            <span className="font-semibold tracking-wide">{applied.code}</span> applied · you save {formatInr(applied.discountPaise)}
          </span>
        </p>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setError(null);
            onChange(null);
          }}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
          aria-label={`Remove coupon ${applied.code}`}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void apply(code);
        }}
        className="flex gap-2"
      >
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Coupon code</span>
          <Tag className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
          <input
            value={code}
            onChange={(event) => {
              setCode(event.target.value.toUpperCase());
              setError(null);
            }}
            maxLength={24}
            autoComplete="off"
            placeholder="Coupon code"
            disabled={disabled}
            className="w-full rounded-full border border-outline-variant bg-surface px-4 py-2.5 pl-9 type-body-md uppercase tracking-wide outline-none focus:border-primary"
          />
        </label>
        <button
          type="submit"
          disabled={!code.trim() || busy || disabled}
          className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2.5 type-label-lg text-on-primary disabled:opacity-50"
        >
          {busy ? <LoaderCircle className="size-4 animate-spin" aria-label="Checking" /> : "Apply"}
        </button>
      </form>
      {error && (
        <p role="alert" className="type-label-sm text-error">
          {error}
        </p>
      )}

      {offers.length > 0 && (
        <div className="rounded-md bg-surface-container-low">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="flex w-full items-center justify-between px-gutter-sm py-2.5 type-label-lg text-on-surface"
          >
            <span>
              {offers.filter((o) => o.eligible).length > 0
                ? `${offers.filter((o) => o.eligible).length} offer${offers.filter((o) => o.eligible).length === 1 ? "" : "s"} available for you`
                : "See offers"}
            </span>
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
          </button>
          {open && (
            <ul className="flex flex-col gap-2 px-gutter-sm pb-gutter-sm">
              {offers.map((offer) => (
                <li key={offer.code} className={cn("rounded-md border border-dashed border-outline-variant p-3", !offer.eligible && "opacity-70")}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="type-label-lg font-semibold tracking-wide text-primary">{offer.code}</p>
                      <p className="type-body-md text-on-surface">{offer.title}</p>
                      {offer.description && <p className="type-label-sm text-on-surface-variant">{offer.description}</p>}
                      {offer.eligible ? (
                        <p className="mt-1 type-label-sm text-tertiary">Save {formatInr(offer.discountPaise)} on this order</p>
                      ) : (
                        <p className="mt-1 type-label-sm text-on-surface-variant">{offer.reason}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!offer.eligible || busy || disabled}
                      onClick={() => void apply(offer.code)}
                      className="shrink-0 rounded-full px-3 py-1.5 type-label-lg text-primary hover:bg-primary/10 disabled:opacity-40"
                    >
                      Apply
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
