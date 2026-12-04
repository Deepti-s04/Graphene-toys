"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

// Tap-to-swap headline: each highlighted word cycles through playful alternatives.
const WORDS = [
  {
    options: ["Wonder", "Giggle", "Explore", "Play"],
    className: "bg-sky-100 text-light-primary decoration-sky-400 hover:bg-sky-200",
  },
  {
    options: ["Tinker", "Stack", "Create", "Build"],
    className: "bg-rose-100 text-light-secondary decoration-rose-400 hover:bg-rose-200",
  },
  {
    options: ["Grow", "Dream", "Invent", "Imagine"],
    className: "bg-amber-100 text-amber-800 decoration-amber-500 hover:bg-amber-200",
  },
] as const;

export function HeroSwapHeadline() {
  const [indexes, setIndexes] = useState<number[]>(() => WORDS.map(() => 0));

  const swap = (wordIndex: number) =>
    setIndexes((current) =>
      current.map((value, i) => (i === wordIndex ? (value + 1) % WORDS[wordIndex].options.length : value)),
    );

  return (
    <div className="flex flex-col items-center gap-3">
      <h1 className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-2 font-headline text-display-lg-mobile text-balance text-light-on-surface md:text-display-lg">
        {WORDS.map((word, i) => {
          const current = word.options[indexes[i]];
          const next = word.options[(indexes[i] + 1) % word.options.length];
          return (
            <span key={i} className="inline-flex items-baseline">
              <button
                type="button"
                onClick={() => swap(i)}
                aria-label={`${current}. Tap to swap for ${next}`}
                className={cn(
                  "cursor-pointer rounded-lg px-2 shadow-sm transition-[background-color,translate,box-shadow] hover:-translate-y-0.5 hover:shadow-md underline decoration-wavy decoration-2 underline-offset-[6px] duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:scale-95",
                  word.className,
                )}
              >
                <span key={current} className="inline-block animate-pop-in">
                  {current}
                </span>
              </button>
              {i < WORDS.length - 1 ? <span aria-hidden="true">,</span> : null}
            </span>
          );
        })}
      </h1>
      <p className="font-mono text-mono-md text-light-on-surface-variant">
        Tap a highlighted word to swap it
      </p>
    </div>
  );
}
