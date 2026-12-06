"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Blocks, ChevronLeft, ChevronRight, Heart } from "lucide-react";

import { useStorefront } from "@/components/storefront/storefront-provider";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

type GalleryImage = { url: string; alt: string };

/** One slide: a photo, optionally a zoomed-in view of it. */
type Slide = GalleryImage & { label: string; zoom: number };

// Single-photo toys get close-up views of that photo (as on the owner's design) until
// more product photography is uploaded.
const VIEWS = [
  { label: "Full view", zoom: 1 },
  { label: "Close-up", zoom: 1.45 },
  { label: "Detail", zoom: 2 },
] as const;

const SWIPE_PX = 40;

/**
 * Product photo carousel: arrows, swipe, arrow keys, dots and thumbnails; hover-to-zoom
 * that follows the mouse; and a heart that saves the toy to favourites.
 */
export function ProductGallery({
  images,
  name,
  productId,
  slug,
  pricePaise,
}: {
  images: GalleryImage[];
  name: string;
  productId: string;
  slug: string;
  pricePaise: number;
}) {
  const { wishlist, toggleWishlist, showToast } = useStorefront();
  const hydrated = useHydrated();
  const saved = hydrated && wishlist.has(productId);

  const slides: Slide[] =
    images.length > 1
      ? images.map((image, i) => ({ ...image, label: `Photo ${i + 1}`, zoom: 1 }))
      : images.length === 1
        ? VIEWS.map((view) => ({ ...images[0], ...view }))
        : [];

  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; id: number } | null>(null);
  const count = slides.length;

  const go = (next: number) => {
    setIndex((next + count) % count);
    setHover(null);
  };

  const heart = (
    <button
      type="button"
      onClick={() => {
        toggleWishlist(productId, { id: productId, name, href: `/shop/${slug}`, image: images[0]?.url ?? null, pricePaise });
        showToast(saved ? `Removed ${name} from favourites` : `Saved ${name} to favourites`);
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from favourites` : `Save ${name} to favourites`}
      className={cn(
        "absolute top-3 right-3 z-20 flex size-10 items-center justify-center rounded-full border border-outline-variant bg-surface-container-lowest/95 shadow-sm backdrop-blur motion-state-change hover:-translate-y-0.5 hover:shadow-md active:scale-90",
        saved ? "text-secondary" : "text-on-surface-variant hover:text-secondary",
      )}
    >
      <Heart key={String(saved)} className={cn("size-5", saved && "animate-cart-bump fill-current")} aria-hidden="true" />
    </button>
  );

  if (count === 0) {
    return (
      <div className="relative">
        {heart}
        <div
          role="img"
          aria-label={name}
          className="flex aspect-square items-center justify-center rounded-xl border border-outline-variant bg-linear-to-br from-amber-50 to-amber-100 text-amber-700"
        >
          <Blocks className="size-24" strokeWidth={1.25} aria-hidden="true" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={`${name} photos`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") go(index + 1);
          if (event.key === "ArrowLeft") go(index - 1);
        }}
        className="group relative overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest p-2.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-3.5"
      >
        {heart}

        <div
          className="relative aspect-square touch-pan-y overflow-hidden rounded-lg bg-surface-container-low select-none"
          onPointerDown={(event) => {
            if (count < 2 || event.pointerType === "mouse") return;
            start.current = { x: event.clientX, id: event.pointerId };
          }}
          onPointerMove={(event) => {
            if (start.current && event.pointerId === start.current.id) {
              setDrag(event.clientX - start.current.x);
              return;
            }
            if (event.pointerType !== "mouse") return;
            const rect = event.currentTarget.getBoundingClientRect();
            setHover({
              x: ((event.clientX - rect.left) / rect.width) * 100,
              y: ((event.clientY - rect.top) / rect.height) * 100,
            });
          }}
          onPointerUp={() => {
            if (!start.current) return;
            if (drag < -SWIPE_PX) go(index + 1);
            else if (drag > SWIPE_PX) go(index - 1);
            start.current = null;
            setDrag(0);
          }}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
          onPointerLeave={() => setHover(null)}
        >
          <div
            className={cn("flex h-full", drag === 0 && "transition-transform duration-300 ease-standard")}
            style={{ transform: `translateX(calc(${-index * 100}% + ${drag}px))` }}
          >
            {slides.map((slide, i) => {
              const zoomed = i === index && hover;
              const scale = zoomed ? Math.max(slide.zoom, 1.8) : slide.zoom;
              return (
                <div
                  key={`${slide.url}-${i}`}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${count}: ${slide.label}`}
                  aria-hidden={i !== index}
                  className="relative h-full w-full shrink-0 cursor-zoom-in overflow-hidden"
                >
                  <Image
                    src={slide.url}
                    alt={i === index ? slide.alt : ""}
                    fill
                    priority={i === 0}
                    draggable={false}
                    sizes="(min-width: 1024px) 520px, 100vw"
                    className="object-cover transition-transform duration-200 ease-out"
                    style={{
                      transform: `scale(${scale})`,
                      transformOrigin: zoomed ? `${hover.x}% ${hover.y}%` : "center",
                    }}
                  />
                </div>
              );
            })}
          </div>

          {count > 1 && (
            <>
              <ArrowButton side="left" onClick={() => go(index - 1)} label="Previous photo" />
              <ArrowButton side="right" onClick={() => go(index + 1)} label="Next photo" />
              <div className="absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1.5" aria-hidden="true">
                {slides.map((slide, i) => (
                  <span
                    key={`${slide.url}-dot-${i}`}
                    className={cn(
                      "h-1.5 rounded-full bg-surface-container-lowest shadow transition-all duration-300",
                      i === index ? "w-5 opacity-100" : "w-1.5 opacity-60",
                    )}
                  />
                ))}
              </div>
            </>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {slides[index].label}, {index + 1} of {count}
        </p>
      </div>

      {count > 1 && (
        <div className="grid grid-cols-4 gap-gutter-sm sm:grid-cols-5" role="group" aria-label="Choose a photo">
          {slides.map((slide, i) => (
            <button
              key={`${slide.url}-thumb-${i}`}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show ${slide.label.toLowerCase()}`}
              aria-current={i === index}
              className={cn(
                "relative aspect-square overflow-hidden rounded-lg border-2 bg-surface-container-low motion-state-change hover:-translate-y-0.5 hover:shadow-md active:scale-95",
                i === index ? "border-primary shadow-md" : "border-outline-variant opacity-80 hover:opacity-100",
              )}
            >
              <Image
                src={slide.url}
                alt=""
                fill
                sizes="96px"
                className="object-cover"
                style={{ transform: `scale(${slide.zoom})` }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ArrowButton({ side, onClick, label }: { side: "left" | "right"; onClick: () => void; label: string }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "absolute top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-container-lowest/90 text-on-surface shadow-md backdrop-blur motion-state-change hover:scale-110 active:scale-95 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100",
        side === "left" ? "left-3" : "right-3",
      )}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  );
}
