"use client";

import { ArrowRight, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { SAMPLE_REVIEWS } from "@/modules/catalog/sample-reviews";
import { SAMPLE_TOYS } from "@/modules/catalog/sample-toys";

// Bestsellers: a slowly turning arc of cards. Each card has a parent's review on top and
// the toy's photo below, linking to the toy's page. Drag or swipe to spin; hover pauses.
// Reduced motion: the wheel stays still.

const AUTO_SPEED = 4; // degrees per second
const TINTS = [
  { panel: "bg-rose-50", avatar: "bg-rose-400", quote: "text-rose-300" },
  { panel: "bg-sky-50", avatar: "bg-sky-500", quote: "text-sky-300" },
  { panel: "bg-emerald-50", avatar: "bg-emerald-500", quote: "text-emerald-300" },
  { panel: "bg-amber-50", avatar: "bg-amber-500", quote: "text-amber-300" },
  { panel: "bg-violet-50", avatar: "bg-violet-500", quote: "text-violet-300" },
] as const;

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const CARDS = SAMPLE_REVIEWS.flatMap((review, i) => {
  const toy = SAMPLE_TOYS.find((t) => t.id === review.toyId);
  return toy ? [{ review, toy, tint: TINTS[i % TINTS.length] }] : [];
});
const STEP = 360 / CARDS.length;

export function ReviewWheel() {
  const wheelRef = useRef<HTMLDivElement>(null);
  const angle = useRef(0);
  const paused = useRef(false);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const dragged = useRef(false);

  const applyAngle = () => {
    if (wheelRef.current) wheelRef.current.style.transform = `rotate(${angle.current}deg)`;
  };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!paused.current && !drag.current) {
        angle.current -= AUTO_SPEED * dt;
        if (wheelRef.current) wheelRef.current.style.transform = `rotate(${angle.current}deg)`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section
      id="bestsellers"
      aria-label="Bestsellers loved by parents"
      className="mx-auto max-w-7xl scroll-mt-24 px-gutter-md pt-section-lg lg:px-page-margin"
    >
      <div className="relative overflow-hidden rounded-xl border border-amber-300/80 bg-light-surface-container-low shadow-sm">
        {/* Grid backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(var(--color-light-outline-variant)_1px,transparent_1px),linear-gradient(90deg,var(--color-light-outline-variant)_1px,transparent_1px)] bg-size-[28px_28px] opacity-60"
        />

        <div className="relative flex flex-col items-center gap-3 px-6 pt-10 text-center lg:pt-12">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/70 px-3.5 py-1 font-body text-label-lg text-amber-950 shadow-sm">
            <Star className="size-4 fill-current" aria-hidden="true" />
            Bestsellers
          </span>
          <h2 className="font-headline text-headline-lg-mobile text-balance text-light-on-surface lg:text-headline-lg">
            Loved by parents, played to pieces by kids
          </h2>
          <p className="max-w-prose font-body text-body-md text-pretty text-light-on-surface-variant">
            Spin the deck to read what families say, then tap a toy to see it up close.
          </p>
        </div>

        {/* Wheel: cards sit on a big circle whose centre is far below the section. */}
        <div
          className="relative h-[460px] cursor-grab touch-pan-y select-none active:cursor-grabbing sm:h-[540px]"
          onPointerEnter={() => (paused.current = true)}
          onPointerLeave={() => {
            paused.current = false;
            drag.current = null;
          }}
          onPointerDown={(event) => {
            drag.current = { x: event.clientX, angle: angle.current };
            dragged.current = false;
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            if (Math.abs(event.clientX - drag.current.x) > 6) dragged.current = true;
            angle.current = drag.current.angle + (event.clientX - drag.current.x) * 0.07;
            applyAngle();
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <div
            ref={wheelRef}
            className="review-wheel absolute top-[calc(100%+560px)] left-1/2 size-0 will-change-transform sm:top-[calc(100%+700px)]"
          >
            {CARDS.map(({ review, toy, tint }, i) => (
              <div
                key={review.id}
                className="absolute top-0 left-0 origin-[0_0] hover:z-20 focus-within:z-20"
                style={{ transform: `rotate(${i * STEP}deg)` }}
              >
                <article className="review-card group absolute -top-[980px] -left-[110px] h-[340px] w-[220px] transition-[translate,scale,filter,opacity] duration-300 ease-card hover:-translate-y-3 hover:scale-110 focus-within:-translate-y-3 focus-within:scale-110 motion-reduce:transition-none sm:-top-[1200px] sm:-left-[130px] sm:h-[400px] sm:w-[260px]">
                  <div className="flex h-full w-full flex-col gap-2.5 rounded-2xl bg-white p-2.5 shadow-[0_18px_40px_-18px_rgb(30_41_59/0.35),0_2px_6px_rgb(30_41_59/0.06)] ring-1 ring-black/5 transition-shadow duration-300 group-hover:shadow-[0_30px_60px_-20px_rgb(30_41_59/0.45),0_4px_12px_rgb(30_41_59/0.08)]">
                    {/* Review */}
                    <figure className={`relative flex flex-col gap-2 overflow-hidden rounded-xl p-3.5 text-left ${tint.panel}`}>
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -top-3 right-2 font-headline text-display-lg leading-none ${tint.quote}`}
                      >
                        ”
                      </span>
                      <div className="flex gap-0.5 text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }, (_, s) => (
                          <Star
                            key={s}
                            className={`size-3.5 ${s < review.rating ? "fill-current" : "opacity-30"}`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <blockquote className="relative line-clamp-3 font-body text-body-md text-light-on-surface sm:line-clamp-4">
                        {review.quote}
                      </blockquote>
                      <figcaption className="flex items-center gap-2 pt-0.5">
                        <span
                          aria-hidden="true"
                          className={`flex size-8 shrink-0 items-center justify-center rounded-full font-body text-label-sm text-white shadow-sm ring-2 ring-white ${tint.avatar}`}
                        >
                          {initials(review.parent)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-body text-label-lg text-light-on-surface">
                            {review.parent}
                          </span>
                          <span className="block truncate font-body text-label-sm text-light-on-surface-variant">
                            Parent of a {review.childAge}-year-old · {review.city}
                          </span>
                        </span>
                      </figcaption>
                    </figure>

                    {/* Toy */}
                    <Link
                      href={`/shop/${toy.id}`}
                      draggable={false}
                      onClick={(event) => {
                        // A drag that ends on a card should not count as a tap.
                        if (dragged.current) event.preventDefault();
                      }}
                      className="group/toy relative flex-1 overflow-hidden rounded-xl bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <Image
                        src={toy.image}
                        alt={toy.name}
                        fill
                        draggable={false}
                        quality={90}
                        sizes="(min-width: 640px) 320px, 260px"
                        style={{ objectPosition: toy.imagePosition }}
                        className="pointer-events-none object-cover transition-transform duration-500 ease-card group-hover/toy:scale-105"
                      />
                      <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/55 via-black/0 to-transparent" />
                      <span className="absolute inset-x-2.5 bottom-2.5 flex items-end justify-between gap-2">
                        <span className="min-w-0 text-left">
                          <span className="block truncate font-body text-title-md text-white drop-shadow-sm">
                            {toy.name}
                          </span>
                          <span className="block font-body text-label-sm text-white/80">View toy</span>
                        </span>
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-light-on-surface shadow-md transition-transform duration-200 group-hover/toy:translate-x-0.5 group-hover/toy:-rotate-12">
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </span>
                      </span>
                    </Link>
                  </div>
                </article>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
