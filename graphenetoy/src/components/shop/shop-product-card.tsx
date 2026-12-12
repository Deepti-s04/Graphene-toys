import Image from "next/image";
import Link from "next/link";
import { Blocks } from "lucide-react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductCard } from "@/modules/catalog/types";

import { AddToCartButton } from "./add-to-cart-button";
import { BuyOnAmazon } from "./buy-on-amazon";
import { ageLabel } from "./shop-options";

// One product in the /shop grid, linking to /shop/[slug]. Server-rendered; hover and press
// effects are CSS only.
// Price, MRP, discount and stock come live from the catalogue.

export function ShopProductCard({
  product,
  index,
  openBagOnAdd = false,
}: {
  product: ProductCard;
  index: number;
  /** Open the bag drawer after adding. Off by default: the card's stepper shows the quantity. */
  openBagOnAdd?: boolean;
}) {
  const { pricePaise, mrpPaise, discountPercent } = product.price;
  const soldOut = product.availability.status === "out_of_stock";
  const lowStock = product.availability.status === "low_stock";

  return (
    <article
      style={{ animationDelay: `${Math.min(index * 35, 280)}ms` }}
      className="group relative flex h-full animate-pop-in cursor-pointer flex-col overflow-hidden rounded-lg border active:scale-[0.99] border-outline-variant bg-surface-container-lowest motion-card-hover hover:-translate-y-1 hover:border-outline hover:shadow-card-hover"
    >
      <div className="relative aspect-square overflow-hidden bg-surface-container-low">
        {product.image ? (
          <Image
            src={product.image.url}
            alt={product.image.alt}
            fill
            sizes="(min-width: 1280px) 300px, (min-width: 1024px) 28vw, (min-width: 640px) 45vw, 50vw"
            className={cn(
              "object-cover transition-transform duration-500 ease-standard group-hover:scale-[1.06]",
              soldOut && "grayscale-[70%]",
            )}
          />
        ) : (
          <div
            role="img"
            aria-label={product.name}
            className="flex h-full items-center justify-center bg-linear-to-br from-amber-50 to-amber-100 text-amber-700"
          >
            <Blocks
              className="size-12 transition-transform duration-300 ease-standard group-hover:scale-110 group-hover:-rotate-6"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </div>
        )}

        <div className="absolute top-2 left-2 flex flex-col items-start gap-1.5">
          {discountPercent >= 10 && !soldOut && (
            <span className="rounded-sm bg-secondary px-2 py-0.5 type-label-sm font-bold text-on-secondary shadow-sm transition-transform duration-200 group-hover:-rotate-3">
              {discountPercent}% off
            </span>
          )}
        </div>

        {(soldOut || lowStock) && (
          <span
            className={cn(
              "absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 type-label-sm font-bold shadow-sm",
              soldOut ? "bg-on-surface/85 text-surface" : "bg-amber-100 text-amber-950",
            )}
          >
            {lowStock && (
              <span aria-hidden="true" className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-500 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
              </span>
            )}
            {soldOut ? "Sold out" : `Only ${product.availability.stockLeft} left`}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-gutter-sm sm:p-gutter-md">
        <div className="flex items-center justify-between gap-2">
          <span className="type-mono-md text-tertiary">{ageLabel(product.ageMin, product.ageMax)}</span>
          {product.brand && <span className="truncate type-label-sm text-on-surface-variant max-sm:hidden">{product.brand.name}</span>}
        </div>
        <h3 className="line-clamp-2 type-title-md text-on-surface">
          {/* Stretched link: the whole card is clickable. */}
          <Link
            href={`/shop/${product.slug}`}
            className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary group-hover:text-primary"
          >
            {product.name}
          </Link>
        </h3>
        {product.shortDescription && (
          <p className="line-clamp-2 type-body-md text-on-surface-variant max-sm:hidden">{product.shortDescription}</p>
        )}

        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-gutter-sm">
          <span className="type-title-md text-on-surface tabular-nums sm:type-title-lg">
            {product.priceVaries && <span className="mr-1 type-label-sm text-on-surface-variant">From</span>}
            {formatInr(pricePaise)}
          </span>
          {discountPercent > 0 && (
            <span className="type-label-sm text-on-surface-variant line-through tabular-nums">
              <span className="sr-only">MRP </span>
              {formatInr(mrpPaise)}
            </span>
          )}
        </div>
        {product.variantCount > 1 && (
          <span className="type-label-sm text-on-surface-variant">{product.variantCount} options</span>
        )}
        <div className="flex flex-col gap-2 pt-gutter-sm">
          <AddToCartButton product={product} openBag={openBagOnAdd} />
          <BuyOnAmazon name={product.name} />
        </div>
      </div>
    </article>
  );
}

export function ShopProductCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest">
      <div className="aspect-square animate-pulse bg-surface-container" />
      <div className="flex flex-col gap-2 p-gutter-md">
        <div className="h-3 w-16 animate-pulse rounded-full bg-surface-container" />
        <div className="h-4 w-4/5 animate-pulse rounded-full bg-surface-container" />
        <div className="h-4 w-3/5 animate-pulse rounded-full bg-surface-container" />
        <div className="mt-2 h-5 w-20 animate-pulse rounded-full bg-surface-container" />
        <div className="mt-2 h-10 w-full animate-pulse rounded-full bg-surface-container" />
        <div className="h-10 w-full animate-pulse rounded-full bg-surface-container" />
      </div>
    </div>
  );
}
