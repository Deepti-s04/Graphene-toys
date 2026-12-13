"use client";

import { Heart } from "lucide-react";

import { cn } from "@/lib/utils";
import { useStorefront } from "@/components/storefront/storefront-provider";
import type { ProductCard } from "@/modules/catalog/types";

// The favourites heart on a /shop card, styled like the landing page's Curated toys heart.
// Saved under the product id with the toy's details, the same as the product page's heart
// (product-gallery.tsx), so both stay in step and the favourites drawer can show it.
// Sits above the card's stretched link (z-10), so clicking it doesn't open the product.

export function CardFavouriteButton({ product }: { product: ProductCard }) {
  const { wishlist, toggleWishlist } = useStorefront();
  const saved = wishlist.has(product.id);

  return (
    <button
      type="button"
      onClick={() =>
        toggleWishlist(product.id, {
          id: product.id,
          name: product.name,
          href: `/shop/${product.slug}`,
          image: product.image?.url ?? null,
          pricePaise: product.price.pricePaise,
        })
      }
      aria-label={saved ? `Remove ${product.name} from saved` : `Save ${product.name} to wishlist`}
      aria-pressed={saved}
      className={cn(
        "absolute top-2.5 right-2.5 z-10 flex size-8 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest/90 transition-transform duration-[120ms] hover:text-secondary active:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        saved ? "text-secondary" : "text-on-surface-variant",
      )}
    >
      <Heart className="size-[18px]" fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}
