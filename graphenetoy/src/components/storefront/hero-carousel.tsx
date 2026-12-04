"use client";

import Image from "next/image";
import { Video } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { useStorefront } from "./storefront-provider";

const SLIDES = 4;
const SWIPE_THRESHOLD = 30;

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Landscape single-slide showcase: 4 random toys per visit, swipe with mouse drag, touch
// or a horizontal trackpad scroll, or jump with the dots.
export function HeroCarousel() {
  const { toys } = useStorefront();
  // First render is deterministic so server and client HTML match; shuffle after mount.
  const [order, setOrder] = useState(() => toys.slice(0, SLIDES));
  const [index, setIndex] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);
  const dragStartX = useRef<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- random order must not run during SSR
    setOrder(shuffled(toys).slice(0, SLIDES));
  }, [toys]);

  const count = order.length;
  const goTo = (next: number) => setIndex(((next % count) + count) % count);
  const swipe = (direction: 1 | -1) => setIndex((current) => (current + direction + count) % count);

  // React's onWheel is passive, so preventDefault needs a native listener.
  useEffect(() => {
    const element = carouselRef.current;
    if (!element) return;
    let locked = false;
    let unlockTimer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) <= 20) return;
      event.preventDefault();
      if (locked) return;
      locked = true;
      setIndex((current) => (current + (event.deltaX > 0 ? 1 : -1) + count) % count);
      unlockTimer = setTimeout(() => {
        locked = false;
      }, 350);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      element.removeEventListener("wheel", onWheel);
      clearTimeout(unlockTimer);
    };
  }, [count]);

  const slide = order[index];

  return (
    <div
      ref={carouselRef}
      aria-label="Toy showcase"
      aria-roledescription="carousel"
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest("[data-carousel-dots]")) return;
        dragStartX.current = event.clientX;
      }}
      onPointerUp={(event) => {
        if (dragStartX.current === null) return;
        const diff = event.clientX - dragStartX.current;
        dragStartX.current = null;
        if (Math.abs(diff) > SWIPE_THRESHOLD) swipe(diff < 0 ? 1 : -1);
      }}
      onPointerCancel={() => {
        dragStartX.current = null;
      }}
      className="group relative h-72 w-full cursor-grab touch-pan-y overflow-hidden rounded-xl border border-sky-300/80 bg-light-inverse-surface select-none active:cursor-grabbing sm:h-96"
    >
      <div className="relative h-full w-full">
        <Image
          key={slide.id}
          src={slide.image}
          alt={`${slide.name} showcase`}
          fill
          sizes="(min-width: 1280px) 600px, (min-width: 1024px) 50vw, 100vw"
          preload={index === 0}
          draggable={false}
          style={{ objectPosition: slide.imagePosition }}
          className="pointer-events-none object-cover transition-transform duration-200 ease-card group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-light-inverse-surface/65 via-transparent to-light-inverse-surface/30" />
        <span className="pointer-events-none absolute top-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-light-inverse-surface/80 px-3.5 py-1.5 font-mono text-mono-md text-light-inverse-on-surface">
          <Video className="size-4 text-light-secondary-fixed" aria-hidden="true" />
          {slide.reelTag} · {index + 1}/{count}
        </span>
        <div className="pointer-events-none absolute right-4 bottom-11 left-4 flex items-center justify-between gap-3">
          <p className="inline-flex items-center rounded-full bg-light-inverse-surface/90 px-4 py-1.5 font-headline text-title-md text-light-inverse-on-surface">
            {slide.name}
          </p>
        </div>
      </div>

      <div
        data-carousel-dots
        role="tablist"
        aria-label="Slide indicators"
        className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-light-inverse-surface/60 px-3 py-1.5"
      >
        {order.map((toy, i) => (
          <button
            key={toy.id}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={`Show slide ${i + 1}: ${toy.name}`}
            onClick={() => goTo(i)}
            className={cn(
              "h-2 rounded-full transition-all duration-[120ms]",
              i === index ? "w-5 bg-white" : "w-2 bg-white/50 hover:bg-white/80",
            )}
          />
        ))}
      </div>
    </div>
  );
}
