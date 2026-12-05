"use client";

import { Check, Gift, Minus, Plus, ShieldCheck, ShoppingBag, Truck } from "lucide-react";
import { useEffect, useState } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";

import { useStorefront } from "./storefront-provider";

const MAX_QTY = 10;

// Quantity stepper, add-to-bag and the trust chips under it. Prices shown here are
// display only; the server will compute real totals at checkout (RFC §4.3).
export function ToyPurchase({ toyId, pricePaise }: { toyId: string; pricePaise: number }) {
  const { addToBag, changeQty } = useStorefront();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1600);
    return () => clearTimeout(timer);
  }, [added]);

  const stepClass =
    "flex size-8 items-center justify-center rounded-full text-light-on-surface transition-[background-color,scale] duration-150 hover:bg-light-surface-container active:scale-85 disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-3 shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-light-primary text-light-on-primary">
          <Gift className="size-4" aria-hidden="true" />
        </span>
        <span className="flex-1">
          <span className="block font-body text-label-lg text-light-on-surface">Gift-ready box included</span>
          <span className="block font-body text-label-sm text-light-on-surface-variant">
            Every order ships in a box that&apos;s ready to wrap
          </span>
        </span>
        <span className="font-body text-label-lg text-emerald-700">Free</span>
      </div>

      <div className="flex flex-wrap items-stretch gap-3">
        <div className="flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest p-1 shadow-sm">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={qty <= 1}
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className={stepClass}
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </button>
          <span key={qty} aria-live="polite" className="w-7 animate-pop-in text-center font-headline text-label-lg tabular-nums">
            {qty}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={qty >= MAX_QTY}
            onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
            className={stepClass}
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            addToBag(toyId);
            if (qty > 1) changeQty(toyId, qty - 1);
            setAdded(true);
          }}
          className={cn(
            "group inline-flex min-w-52 flex-1 items-center justify-center gap-2 rounded-full px-5 py-2.5 font-body text-label-lg text-light-on-primary shadow-md transition-[background-color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.98]",
            added ? "bg-emerald-600" : "bg-light-primary hover:bg-light-primary-container",
          )}
        >
          {added ? (
            <>
              <Check className="size-[18px] animate-pop-in" aria-hidden="true" />
              Added to bag
            </>
          ) : (
            <>
              <ShoppingBag className="size-[18px] transition-transform duration-200 group-hover:-rotate-12" aria-hidden="true" />
              Add to bag · {formatInr(pricePaise * qty)}
            </>
          )}
        </button>
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {[
          { icon: ShieldCheck, label: "Child-safe materials", className: "text-emerald-600" },
          { icon: Truck, label: "Free shipping over ₹999", className: "text-light-primary" },
        ].map(({ icon: Icon, label, className }) => (
          <li
            key={label}
            className="group flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-2 font-body text-label-sm text-light-on-surface shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <Icon className={cn("size-3.5 shrink-0 transition-transform duration-200 group-hover:scale-125", className)} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
