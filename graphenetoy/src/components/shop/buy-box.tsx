"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check, Gift, Minus, Plus, ShieldCheck, ShoppingBag, ShoppingCart, Truck, Zap } from "lucide-react";

import { BuyOnAmazon } from "@/components/shop/buy-on-amazon";
import { useStorefront } from "@/components/storefront/storefront-provider";
import { formatInr } from "@/lib/money";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";
import { MAX_LINE_QTY } from "@/modules/catalog/constants";
import type { Availability, VariantDto } from "@/modules/catalog/types";
import { FREE_SHIPPING_THRESHOLD_PAISE } from "@/modules/checkout/constants";

// Buy box for /shop/[slug]: price, stock, option picker, quantity, Add to cart and Buy now.
// Everything shown comes from the catalogue (live price and stock) and updates as the
// shopper picks a colour, size and so on. The bag is the browser preview; checkout prices
// the order again on the server.

type BuyBoxProduct = { id: string; slug: string; name: string; image: string | null; amazonAsin: string | null };

function findVariant(variants: VariantDto[], picked: Record<string, string>) {
  return variants.find((variant) => Object.entries(picked).every(([key, value]) => variant.attributes[key] === value));
}

export function BuyBox({
  product,
  variants,
  options,
}: {
  product: BuyBoxProduct;
  variants: VariantDto[];
  options: Record<string, string[]>;
}) {
  const names = Object.keys(options);
  // Start on the first variant that can be bought.
  const initial = variants.find((v) => v.availability.status !== "out_of_stock") ?? variants[0];
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    Object.fromEntries(names.map((name) => [name, initial.attributes[name]])),
  );
  const variant = (names.length ? findVariant(variants, picked) : initial) ?? initial;
  const { pricePaise, mrpPaise, discountPercent } = variant.price;
  const soldOut = variant.availability.status === "out_of_stock";
  const maxQty = soldOut ? 0 : Math.min(variant.availability.stockLeft ?? MAX_LINE_QTY, MAX_LINE_QTY);
  const optionLabel = names.length ? names.map((name) => picked[name]).join(" · ") : null;

  const router = useRouter();
  const hydrated = useHydrated();
  const { bag, addItemToBag, changeQty } = useStorefront();
  const inBag = hydrated ? (bag.find((line) => line.toy.id === variant.id)?.qty ?? 0) : 0;
  const room = Math.max(maxQty - inBag, 0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [buying, setBuying] = useState(false);
  const chosenQty = Math.max(1, Math.min(qty, Math.max(room, 1)));

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1800);
    return () => clearTimeout(timer);
  }, [added]);

  const bagItem = {
    id: variant.id,
    name: optionLabel ? `${product.name} (${optionLabel})` : product.name,
    pricePaise,
    image: product.image,
    maxQty,
  };

  function addToCart() {
    if (room === 0) return;
    addItemToBag(bagItem, { quantity: chosenQty, openBag: false });
    setAdded(true);
    setQty(1);
  }

  function buyNow() {
    if (soldOut) return;
    setBuying(true);
    // Checkout with this many of this toy (the rest of the bag stays in it too).
    if (inBag === 0) addItemToBag(bagItem, { quantity: chosenQty, openBag: false, silent: true });
    else if (inBag < chosenQty) changeQty(variant.id, chosenQty - inBag);
    router.push("/checkout");
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-1">
        <div key={variant.id} className="flex animate-pop-in flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="type-headline-md text-on-surface tabular-nums">{formatInr(pricePaise)}</span>
          {discountPercent > 0 && (
            <>
              <span className="type-body-lg text-on-surface-variant line-through tabular-nums">
                <span className="sr-only">MRP </span>
                {formatInr(mrpPaise)}
              </span>
              <span className="rounded-sm bg-secondary px-2 py-0.5 type-label-lg font-bold text-on-secondary">
                {discountPercent}% off
              </span>
            </>
          )}
        </div>
        <p className="type-label-sm text-on-surface-variant">Inclusive of all taxes · MRP {formatInr(mrpPaise)}</p>
      </div>

      <StockLine availability={variant.availability} />

      {names.map((name) => (
        <fieldset key={name} className="flex flex-col gap-gutter-sm">
          <legend className="mb-gutter-sm type-label-lg text-on-surface capitalize">
            {name}: <span className="font-bold">{picked[name]}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {options[name].map((value) => {
              const candidate = findVariant(variants, { ...picked, [name]: value });
              const unavailable = !candidate || candidate.availability.status === "out_of_stock";
              const selected = picked[name] === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPicked((current) => ({ ...current, [name]: value }))}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border-2 px-4 py-2 type-label-lg motion-state-change hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    selected
                      ? "border-primary bg-primary/8 text-primary"
                      : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-outline",
                    unavailable && "text-on-surface-variant line-through decoration-2",
                  )}
                >
                  {selected && <Check className="size-4 animate-pop-in" aria-hidden="true" />}
                  {value}
                  {unavailable && <span className="sr-only"> (sold out)</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div className="flex items-center gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 py-3 shadow-sm motion-card-hover hover:-translate-y-0.5 hover:shadow-md">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
          <Gift className="size-4" aria-hidden="true" />
        </span>
        <span className="flex-1">
          <span className="block type-label-lg text-on-surface">Gift-ready box included</span>
          <span className="block type-label-sm text-on-surface-variant">Every order ships in a box that&apos;s ready to wrap</span>
        </span>
        <span className="type-label-lg text-tertiary">Free</span>
      </div>

      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="type-label-lg text-on-surface">Quantity</span>
          <div
            className={cn(
              "flex w-fit items-center gap-1 rounded-full border border-outline-variant bg-surface-container-lowest p-1 shadow-sm",
              room === 0 && "opacity-50",
            )}
          >
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={chosenQty <= 1}
              onClick={() => setQty(chosenQty - 1)}
              className={STEP_CLASS}
            >
              <Minus className="size-4" aria-hidden="true" />
            </button>
            <span key={chosenQty} aria-live="polite" aria-label={`Quantity ${chosenQty}`} className="w-8 animate-pop-in text-center type-title-md tabular-nums">
              {chosenQty}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              disabled={chosenQty >= room}
              onClick={() => setQty(chosenQty + 1)}
              className={STEP_CLASS}
            >
              <Plus className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <button
            type="button"
            onClick={addToCart}
            disabled={room === 0}
            className={cn(
              "group inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-full px-5 type-label-lg text-on-primary shadow-md motion-state-change enabled:hover:-translate-y-0.5 enabled:hover:shadow-lg enabled:active:translate-y-0 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-surface-container disabled:text-on-surface-variant disabled:shadow-none",
              added ? "bg-emerald-600" : "xmas-cta bg-primary enabled:hover:bg-primary/90",
            )}
          >
            {added ? (
              <>
                <Check className="size-5 animate-pop-in" strokeWidth={3} aria-hidden="true" />
                Added
              </>
            ) : soldOut ? (
              "Sold out"
            ) : room === 0 ? (
              `Max ${maxQty} in bag`
            ) : (
              <>
                <ShoppingCart className="size-5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:-rotate-12" aria-hidden="true" />
                Add to cart
              </>
            )}
          </button>

          <button
            type="button"
            onClick={buyNow}
            disabled={soldOut || buying}
            className="group inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-full bg-amber-400 px-5 type-label-lg text-amber-950 shadow-md motion-state-change enabled:hover:-translate-y-0.5 enabled:hover:bg-amber-300 enabled:hover:shadow-lg enabled:active:translate-y-0 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Zap className="size-5 transition-transform duration-200 group-enabled:group-hover:scale-125" aria-hidden="true" />
            {buying ? "Opening…" : "Buy now"}
          </button>
        </div>

        <BuyOnAmazon name={product.name} asin={product.amazonAsin} size="lg" />

        {inBag > 0 && (
          <p className="flex animate-pop-in items-center gap-1.5 type-label-sm text-on-surface-variant">
            <ShoppingBag className="size-3.5 text-primary" aria-hidden="true" />
            {inBag} in your bag ·{" "}
            <button type="button" onClick={() => router.push("/checkout")} className="text-primary underline-offset-2 hover:underline">
              Go to checkout
            </button>
          </p>
        )}
      </div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {[
          { icon: ShieldCheck, label: "Child-safe materials", className: "text-tertiary" },
          { icon: Truck, label: `Free shipping over ${formatInr(FREE_SHIPPING_THRESHOLD_PAISE)}`, className: "text-primary" },
        ].map(({ icon: Icon, label, className }) => (
          <li
            key={label}
            className="group flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-2 type-label-sm text-on-surface shadow-sm motion-state-change hover:-translate-y-0.5 hover:shadow-md"
          >
            <Icon className={cn("size-3.5 shrink-0 transition-transform duration-200 group-hover:scale-125", className)} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>

      <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-md gap-y-1 type-label-sm text-on-surface-variant">
        <dt>SKU</dt>
        <dd key={variant.sku} className="animate-pop-in type-mono-md text-on-surface">
          {variant.sku}
        </dd>
      </dl>
    </div>
  );
}

const STEP_CLASS =
  "flex size-9 items-center justify-center rounded-full text-on-surface motion-state-change hover:bg-surface-container active:scale-90 disabled:opacity-35 disabled:hover:bg-transparent";

function StockLine({ availability }: { availability: Availability }) {
  if (availability.status === "out_of_stock") {
    return (
      <p className="inline-flex w-fit items-center gap-2 rounded-full bg-surface-container px-3 py-1.5 type-label-lg text-on-surface-variant">
        <span className="size-2 rounded-full bg-outline" aria-hidden="true" />
        Sold out
      </p>
    );
  }
  const low = availability.status === "low_stock";
  return (
    <p
      className={cn(
        "inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 type-label-lg",
        low ? "bg-amber-100 text-amber-950" : "bg-tertiary/10 text-tertiary",
      )}
    >
      <span aria-hidden="true" className="relative flex size-2">
        {low && <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-60 motion-reduce:hidden" />}
        <span className={cn("relative inline-flex size-2 rounded-full", low ? "bg-amber-500" : "bg-tertiary")} />
      </span>
      {low ? `Only ${availability.stockLeft} left in stock` : "In stock"}
    </p>
  );
}
