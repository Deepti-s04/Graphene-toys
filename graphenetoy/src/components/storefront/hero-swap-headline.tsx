"use client";

import { animate, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

// Tap-to-swap headline: each highlighted word cycles through playful alternatives.
// Slot machine: the three reels are already whirling when the page first paints (CSS, so there
// is never an empty box while the page wakes up). As soon as the browser has picked this load's
// random words, all three slow down together and land on their words at the same moment with an
// overshoot and a small thud. Skipped for reduced motion (the random words still apply).
const WORDS = [
  {
    options: ["Wonder", "Giggle", "Explore", "Play"],
    className:
      "bg-sky-100 text-light-primary decoration-sky-400 hover:bg-sky-200",
  },
  {
    options: ["Tinker", "Stack", "Create", "Build"],
    className:
      "bg-rose-100 text-light-secondary decoration-rose-400 hover:bg-rose-200",
  },
  {
    options: ["Grow", "Dream", "Invent", "Imagine"],
    className:
      "bg-amber-100 text-amber-800 decoration-amber-500 hover:bg-amber-200",
  },
] as const;

/** Time from "words picked" to landing. Every reel uses it, so all three stop together. */
const SPIN_SECONDS = 2.2;
/** How many times each reel cycles through its words before stopping. */
const REEL_LOOPS = 4;
/** The whirling reel before the pick: the words repeated this many times, shifted one repeat per turn. */
const IDLE_REPEATS = 5;
/**
 * After locking in, each chip swings into its own hang (tilt and drop, from its top edge),
 * then sways. `sway` waits for the swing to finish; the offsets keep the three out of step.
 */
const HANG = [
  { rotate: "-3deg", translate: "0 0.06em", sway: "0.75s" },
  { rotate: "2.5deg", translate: "0 0.16em", sway: "1.05s" },
  { rotate: "-2deg", translate: "0 0.02em", sway: "0.9s" },
];

export function HeroSwapHeadline() {
  return (
    <div className="flex flex-col items-center gap-3">
      <h1 className="flex flex-wrap items-baseline justify-center gap-x-3 gap-y-2 font-headline text-display-lg-mobile text-balance text-light-on-surface sky-ink md:text-display-lg">
        {WORDS.map((word, i) => (
          <span key={i} className="inline-flex items-baseline">
            <SwapWord
              options={word.options}
              className={word.className}
              reelIndex={i}
            />
            {i < WORDS.length - 1 ? <span aria-hidden="true">,</span> : null}
          </span>
        ))}
      </h1>
      <p className="font-mono text-mono-md text-light-on-surface-variant sky-ink-muted">
        Tap a highlighted word to swap it
      </p>
    </div>
  );
}

function SwapWord({
  options,
  className,
  reelIndex,
}: {
  options: readonly string[];
  className: string;
  reelIndex: number;
}) {
  // Null until the browser picks this load's random word (server HTML shows the first one).
  const [index, setIndex] = useState<number | null>(null);
  const [swapped, setSwapped] = useState(false);
  const [phase, setPhase] = useState<"idle" | "spinning" | "done">("idle");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const stripRef = useRef<HTMLSpanElement>(null);

  const picked = index !== null;
  const shown = index ?? 0;
  const current = options[shown];
  const next = options[(shown + 1) % options.length];

  // Reel: loops through all words, lands on the chosen word, and has one extra word below it
  // for the overshoot. Before the pick it is just the words repeated (whirling in CSS).
  const reel = picked
    ? [...Array.from({ length: REEL_LOOPS }, () => options).flat(), options[shown], options[(shown + 1) % options.length]]
    : Array.from({ length: IDLE_REPEATS }, () => options).flat();
  const stopAt = reel.length - 2;

  // Pick a random word for this load, in the browser only.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- random must not run on the server
    setIndex(Math.floor(Math.random() * options.length));
  }, [options.length]);

  useEffect(() => {
    const strip = stripRef.current;
    const button = buttonRef.current;
    if (!picked || phase !== "idle" || !strip || !button) return;

    let cancelled = false;
    const running: AnimationPlaybackControls[] = [];
    const pct = (item: number) => `${(-item / reel.length) * 100}%`;
    const duration = SPIN_SECONDS;

    async function run() {
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setPhase("spinning");
        // Hand over from the CSS whirl to the landing animation.
        strip!.style.animation = "none";
        strip!.style.filter = "";

        // Fast spin that slows down, runs a little past the word, then settles back on it.
        const spin = animate(
          strip!,
          { y: ["0%", pct(stopAt + 0.28), pct(stopAt)] },
          {
            duration,
            times: [0, 0.86, 1],
            ease: [
              [0.3, 0.7, 0.35, 1],
              [0.4, 0, 0.3, 1],
            ],
          },
        );
        // Motion blur while it's moving fast.
        const blur = animate(
          strip!,
          { filter: ["blur(0px)", "blur(2px)", "blur(1.5px)", "blur(0px)"] },
          { duration: duration * 0.86, times: [0, 0.15, 0.65, 1] },
        );
        running.push(spin, blur);
        await spin;
        if (cancelled) return;

        // Lock-in thud: the chip dips, wobbles and pops back.
        const thud = animate(
          button!,
          {
            y: [0, 5, -3, 1, 0],
            rotate: [0, -3, 2.5, -1, 0],
            scale: [1, 1.07, 0.97, 1.01, 1],
          },
          { duration: 0.42, ease: "easeOut" },
        );
        running.push(thud);
        await thud;
      }
      if (cancelled) return;
      setPhase("done");
      // Last reel locked: tell the hero, so the Christmas sleigh starts its glide now
      // (christmas.css: [data-words-rolled] .xh-sleigh).
      if (reelIndex === WORDS.length - 1) button!.closest("section")?.setAttribute("data-words-rolled", "");
    }

    void run();
    return () => {
      cancelled = true;
      for (const controls of running) controls.stop();
    };
    // Runs once, after the random word is picked. The reel is derived from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  function swap() {
    if (phase !== "done") return;
    setSwapped(true);
    setIndex((value) => ((value ?? 0) + 1) % options.length);
  }

  const hang = HANG[reelIndex % HANG.length];

  return (
    // Hanging holder: level while spinning; once locked in it swings (springy overshoot)
    // into a tilt and drop from its top edge, then sways gently. Kept separate from the
    // button so it doesn't fight the hover lift or the lock-in thud.
    <span
      className={cn(
        "inline-block origin-top transition-[rotate,translate] duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
        phase === "done" && "motion-safe:animate-hero-sway",
      )}
      style={
        phase === "done"
          ? { rotate: hang.rotate, translate: hang.translate, animationDelay: hang.sway }
          : undefined
      }
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={swap}
        aria-label={`${current}. Tap to swap for ${next}`}
        className={cn(
          "cursor-pointer rounded-lg px-2 shadow-sm transition-[background-color,translate,box-shadow] hover:-translate-y-0.5 hover:shadow-md underline decoration-wavy decoration-2 underline-offset-[6px] duration-[120ms] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:scale-95",
          className,
        )}
      >
        {phase === "done" ? (
          <span
            key={current}
            className={cn("inline-block", swapped && "animate-pop-in")}
          >
            {current}
          </span>
        ) : (
          <span className="relative inline-block">
            {/* Keeps the chip exactly the size of the final word. */}
            <span className="invisible">{current}</span>
            {/* The reel window: clips only top and bottom, fades the edges like a drum. */}
            <span
              aria-hidden="true"
              className={cn(
                "absolute inset-0 [clip-path:inset(0_-100vw)]",
                "[mask-image:linear-gradient(to_bottom,transparent,black_22%,black_78%,transparent)]",
              )}
            >
              <span
                ref={stripRef}
                className={cn(
                  "absolute inset-x-0 top-0 flex flex-col items-center will-change-transform",
                  // Whirls in CSS until the random words are picked and the landing animation takes over.
                  phase === "idle" && "hero-reel-spin blur-[1.5px] [animation:hero-reel-spin_0.55s_linear_infinite]",
                )}
                style={phase === "idle" ? ({ "--reel-shift": `${-100 / IDLE_REPEATS}%` } as React.CSSProperties) : undefined}
              >
                {reel.map((word, k) => (
                  <span key={k} className="block whitespace-nowrap">
                    {word}
                  </span>
                ))}
              </span>
            </span>
          </span>
        )}
      </button>
    </span>
  );
}
