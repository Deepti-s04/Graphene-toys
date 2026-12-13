"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { useHydrated } from "@/lib/use-hydrated";
import { useStorefront } from "@/components/storefront/storefront-provider";
import { MAX_LINE_QTY } from "@/modules/catalog/constants";
import type { ProductCard } from "@/modules/catalog/types";

// The cart control on a /shop card. One-option toys go straight into the bag, and once
// they're in it the button turns into a − qty + stepper (at 1, − becomes a bin). Toys
// with several options link to their page so the shopper picks one first. It sits above
// the card's stretched link (relative z-10), so clicking it doesn't open the product.
// The bag is still the browser-only preview (see StorefrontProvider); the server prices
// everything at checkout.

const base =
  "relative z-10 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full px-3 type-label-lg motion-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

const stepClass =
  "flex size-8 items-center justify-center rounded-full text-primary motion-state-change hover:bg-primary/15 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-35 disabled:hover:bg-transparent";

export function AddToCartButton({
  product,
  openBag = false,
  compact = false,
}: {
  product: ProductCard;
  openBag?: boolean;
  /** Small pill beside the price (Curated-toys-style card): "Add" / "Options", auto width. */
  compact?: boolean;
}) {
  const { bag, addItemToBag, changeQty } = useStorefront();
  // The saved bag is browser-only; wait for hydration so server and client HTML match.
  const hydrated = useHydrated();

  if (product.availability.status === "out_of_stock") {
    return (
      <button type="button" disabled className={cn(base, compact && "sm:w-auto sm:px-4", "cursor-not-allowed bg-surface-container text-on-surface-variant")}>
        Sold out
      </button>
    );
  }

  if (product.variantCount > 1) {
    return (
      <Link
        href={`/shop/${product.slug}`}
        aria-label={compact ? `Choose options for ${product.name}` : undefined}
        className={cn(base, compact && "sm:w-auto sm:px-4", "xmas-cta group/cart bg-primary text-on-primary shadow-sm hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md active:translate-y-0 active:scale-95")}
      >
        <ShoppingCart className="size-4 transition-transform duration-200 group-hover/cart:-rotate-12" aria-hidden="true" />
        {compact ? "Options" : "Choose options"}
      </Link>
    );
  }

  const id = product.variantId;
  const qty = hydrated ? (bag.find((line) => line.toy.id === id)?.qty ?? 0) : 0;
  const maxQty = Math.min(product.availability.stockLeft ?? MAX_LINE_QTY, MAX_LINE_QTY);

  if (qty > 0) {
    return (
      <div
        role="group"
        aria-label={`${product.name} in your bag`}
        className={cn(
          "relative z-10 flex h-10 animate-pop-in items-center justify-between rounded-full border-2 border-primary bg-primary/10 px-0.5",
          compact ? "w-full sm:w-30 sm:shrink-0" : "w-full",
        )}
      >
        <button
          type="button"
          onClick={() => changeQty(id, -1)}
          aria-label={qty === 1 ? `Remove ${product.name} from bag` : `Decrease ${product.name} quantity`}
          className={cn(stepClass, qty === 1 && "hover:bg-error/10 hover:text-error")}
        >
          {qty === 1 ? <Trash2 className="size-4" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}
        </button>
        <span aria-live="polite" className="flex items-baseline gap-1 text-primary">
          <span key={qty} className="inline-block animate-pop-in type-title-md tabular-nums">
            {qty}
          </span>
          <span className={cn("type-label-sm", compact ? "sr-only" : "max-sm:sr-only")}>in bag</span>
        </span>
        <button
          type="button"
          onClick={() => changeQty(id, 1)}
          disabled={qty >= maxQty}
          aria-label={`Increase ${product.name} quantity`}
          title={qty >= maxQty ? `You can add up to ${maxQty}` : undefined}
          className={stepClass}
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={`Add ${product.name} to cart`}
      onClick={() =>
        addItemToBag(
          {
            id,
            name: product.name,
            pricePaise: product.price.pricePaise,
            image: product.image?.url ?? null,
            maxQty,
          },
          { openBag },
        )
      }
      className={cn(
        base,
        compact && "sm:w-auto sm:px-4",
        "xmas-cta group/cart bg-primary text-on-primary shadow-sm hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-md active:translate-y-0 active:scale-95",
      )}
    >
      <ShoppingCart
        className="size-4 transition-transform duration-200 group-hover/cart:-translate-y-0.5 group-hover/cart:-rotate-12"
        aria-hidden="true"
      />
      {compact ? "Add" : "Add to cart"}
    </button>
  );
}
