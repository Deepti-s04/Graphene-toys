import Image from "next/image";
import Link from "next/link";
import { Blocks, Star } from "lucide-react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { ProductCard } from "@/modules/catalog/types";

import { AddToCartButton } from "./add-to-cart-button";
import { BuyOnAmazon } from "./buy-on-amazon";
import { CardFavouriteButton } from "./card-favourite-button";
import { AgeSticker, cardShell, toneForAge } from "./age-style";

// One product in the /shop grid (also /new-arrivals, checkout extras and "more like this"),
// linking to /shop/[slug]. Same look as the landing page's Curated toys card (featured-toys.tsx):
// photo with a favourites heart, age + rating, name, description, price beside a small Add
// button, then Buy on Amazon. Server-rendered; only the heart and the cart button are client
// components. Price, MRP, discount, stock and rating come live from the catalogue.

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
  const tone = toneForAge(product.ageMin);

  return (
    <article
      style={{ animationDelay: `${Math.min(index * 35, 280)}ms` }}
      className={cn(
        "group relative flex h-full animate-pop-in flex-col justify-between gap-4 rounded-xl bg-surface-container-lowest p-4 sm:p-5",
        cardShell(tone),
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="relative">
        <div className={cn("relative h-52 w-full overflow-hidden rounded-md sm:h-56", tone.photo)}>
          {product.image ? (
            <Image
              src={product.image.url}
              alt={product.image.alt}
              fill
              sizes="(min-width: 1280px) 280px, (min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className={cn(
                "object-cover transition-transform duration-200 ease-card group-hover:scale-105",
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

          {discountPercent >= 10 && !soldOut && (
            <span className="absolute top-2.5 left-2.5 rounded-full bg-secondary px-2.5 py-1 type-label-sm font-bold text-on-secondary shadow-sm">
              {discountPercent}% off
            </span>
          )}

          <CardFavouriteButton product={product} />

          {(soldOut || lowStock) && (
            <span
              className={cn(
                "absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 type-label-sm font-bold shadow-sm",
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
        <AgeSticker min={product.ageMin} max={product.ageMax} tone={tone} />
        </div>

        <header className="flex flex-col gap-1.5 pt-3">
          <div className="flex items-center justify-between gap-2">
            {product.brand ? <span className="truncate type-label-sm text-on-surface-variant">{product.brand.name}</span> : <span />}
            {product.rating && (
              <span className="inline-flex items-center gap-1 type-label-sm text-on-surface-variant tabular-nums">
                <Star className={cn("size-3.5 fill-current", tone.star)} aria-hidden="true" />
                <span className="sr-only">Rated </span>
                <strong className="font-extrabold text-on-surface">{product.rating.average}</strong>
                <span>({product.rating.count})</span>
              </span>
            )}
          </div>
          <h3 className="type-title-md text-on-surface">
            {/* Stretched link: the whole card opens the toy. */}
            <Link
              href={`/shop/${product.slug}`}
              className="rounded-sm underline-offset-4 transition-colors duration-[120ms] after:absolute after:inset-0 after:rounded-xl hover:text-primary hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary"
            >
              {product.name}
            </Link>
          </h3>
          {product.shortDescription && (
            <p className="line-clamp-2 type-body-md sm:line-clamp-3 text-on-surface-variant">{product.shortDescription}</p>
          )}
        </header>
      </div>

      {/* One grid, two layouts. Phones: price on its own row, the two buttons side by side under it.
          sm and up: price beside the small Add button, Buy on Amazon full width at the bottom. */}
      <div className="grid grid-cols-2 items-center gap-2 border-t border-outline-variant/40 pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-3 sm:gap-y-2.5">
        <div className="col-span-2 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 sm:col-span-1 sm:flex-col sm:items-start sm:gap-0">
          <span className="type-title-lg font-extrabold text-on-surface tabular-nums">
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
        <AddToCartButton product={product} openBag={openBagOnAdd} compact />
        <BuyOnAmazon name={product.name} asin={product.amazonAsin} size="sm" className="h-10 min-w-0 px-2 sm:col-span-2 sm:h-9 sm:px-3" />
      </div>
    </article>
  );
}

export function ShopProductCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-4">
      <div className="h-48 animate-pulse rounded-md bg-surface-container" />
      <div className="flex flex-col gap-2">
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
