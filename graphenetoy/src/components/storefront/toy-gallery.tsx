"use client";

import { Heart } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";
import type { SampleToy } from "@/modules/catalog/sample-toys";

import { useStorefront } from "./storefront-provider";

// Product gallery: main photo with hover-to-zoom that follows the cursor, a save button,
// and thumbnails. Sample toys have one photo each, so the thumbnails are close-up crops
// of it until real product photography exists.
const VIEWS = [
  { label: "Full view", zoom: 1 },
  { label: "Close-up", zoom: 1.45 },
  { label: "Detail", zoom: 2 },
] as const;

export function ToyGallery({ toy }: { toy: SampleToy }) {
  const { wishlist, toggleWishlist } = useStorefront();
  const saved = wishlist.has(toy.id);
  const [view, setView] = useState(0);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);

  const zoom = hover ? Math.max(VIEWS[view].zoom, 1.8) : VIEWS[view].zoom;
  const origin = hover ? `${hover.x}% ${hover.y}%` : (toy.imagePosition ?? "center");

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3.5 shadow-sm">
        <button
          type="button"
          onClick={() => toggleWishlist(toy.id)}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${toy.name} from saved toys` : `Save ${toy.name}`}
          className={cn(
            "absolute top-3 right-3 z-10 flex size-9 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest shadow-sm transition-[translate,box-shadow,color] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:scale-90",
            saved ? "text-light-secondary" : "text-light-on-surface-variant hover:text-light-secondary",
          )}
        >
          <Heart key={String(saved)} className={cn("size-4", saved && "animate-cart-bump fill-current")} aria-hidden="true" />
        </button>

        <div
          className="relative aspect-square cursor-zoom-in overflow-hidden rounded-lg bg-light-surface-container"
          onPointerMove={(event) => {
            if (event.pointerType !== "mouse") return;
            const rect = event.currentTarget.getBoundingClientRect();
            setHover({
              x: ((event.clientX - rect.left) / rect.width) * 100,
              y: ((event.clientY - rect.top) / rect.height) * 100,
            });
          }}
          onPointerLeave={() => setHover(null)}
        >
          <Image
            key={view}
            src={toy.image}
            alt={`${toy.name}, ${VIEWS[view].label.toLowerCase()}`}
            fill
            preload
            quality={90}
            sizes="(min-width: 1024px) 460px, 100vw"
            style={{ objectPosition: toy.imagePosition, transform: `scale(${zoom})`, transformOrigin: origin }}
            className="animate-pop-in object-cover transition-transform duration-300 ease-out motion-reduce:transition-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5" role="tablist" aria-label="Photo views">
        {VIEWS.map((item, i) => (
          <button
            key={item.label}
            type="button"
            role="tab"
            aria-selected={view === i}
            aria-label={item.label}
            onClick={() => setView(i)}
            className={cn(
              "relative aspect-[16/10] overflow-hidden rounded-lg border-2 bg-light-surface-container-lowest p-1 shadow-sm transition-[translate,box-shadow,border-color] duration-200 ease-out hover:-translate-y-1 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary",
              view === i ? "border-light-primary" : "border-light-outline-variant",
            )}
          >
            <span className="relative block h-full w-full overflow-hidden rounded-md">
              <Image
                src={toy.image}
                alt=""
                fill
                sizes="180px"
                style={{ objectPosition: toy.imagePosition, transform: `scale(${item.zoom})` }}
                className="object-cover"
              />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
