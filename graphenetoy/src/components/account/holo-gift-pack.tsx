"use client";

import { Check, Copy, RotateCcw } from "lucide-react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { WelcomeOffer } from "@/modules/coupons/types";

// Welcome gift card on /account, sealed in a holographic cobalt card pack. Drag (laptop) or
// swipe (phone) across the top strip to tear it open (or press "Open it"): the flap rips off,
// the card slides out, the pack drops away and the holo card tilts and shines with the pointer.
// "Pack it up again" plays it backwards: the pack rises back, the card slides in, the flap
// flies back on, then a shine sweeps across, the pack squishes and a gold seal stamps on.
// The card shows the live welcome coupon from the database (ADR-040), so its code and value are
// whatever the store owner has set, and it is usable at checkout.
/** How far across the strip the tear must go before letting go opens the pack. */
const OPEN_AT = 0.7;
const TEETH = 18;

/** Crimped (zigzag) edge for clip-path: the top of the flap or the bottom of the body. */
function crimp(edge: "top" | "bottom", depth = 7) {
  const points: string[] = [];
  if (edge === "top") {
    for (let i = 0; i <= TEETH; i++) points.push(`${(i / TEETH) * 100}% ${i % 2 ? depth : 0}px`);
    points.push("100% 100%", "0% 100%");
  } else {
    points.push("0% 0%", "100% 0%");
    for (let i = TEETH; i >= 0; i--) points.push(`${(i / TEETH) * 100}% calc(100% - ${i % 2 ? depth : 0}px)`);
  }
  return `polygon(${points.join(", ")})`;
}

/** Jagged rip line across the pack, drawn as far as the tear has gone. */
const RIP_PATH = Array.from({ length: 25 }, (_, i) => `${i === 0 ? "M" : "L"}${(i / 24) * 100} ${i % 2 ? 2 : 8}`).join(" ");

type Pointer = { x: number; y: number };

/** Foil rainbow + glare that follow the pointer. */
function Holo({ pointer, strength = 1 }: { pointer: Pointer; strength?: number }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mix-blend-color-dodge dark:[--holo:0.5]"
        style={{
          opacity: `calc(${0.55 * strength} * var(--holo, 1))`,
          backgroundImage:
            "linear-gradient(115deg, transparent 18%, rgb(255 80 200 / 0.7) 32%, rgb(80 230 255 / 0.7) 44%, rgb(255 240 90 / 0.65) 56%, rgb(90 255 150 / 0.6) 66%, transparent 82%)",
          backgroundSize: "260% 260%",
          backgroundPosition: `${pointer.x * 100}% ${pointer.y * 100}%`,
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mix-blend-overlay dark:[--holo:0.6]"
        style={{
          opacity: `calc(${0.8 * strength} * var(--holo, 1))`,
          backgroundImage: `radial-gradient(circle at ${pointer.x * 100}% ${pointer.y * 100}%, rgb(255 255 255 / 0.75), transparent 48%)`,
        }}
      />
    </>
  );
}

/** Glossy five-point star mascot with a face. */
function StarMascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="star-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff6b0" />
          <stop offset="0.45" stopColor="#ffd34d" />
          <stop offset="0.75" stopColor="#ff9ed8" />
          <stop offset="1" stopColor="#8fe8ff" />
        </linearGradient>
      </defs>
      <path
        d="M50 6 L62 36 L94 38 L69 58 L78 90 L50 72 L22 90 L31 58 L6 38 L38 36 Z"
        fill="url(#star-foil)"
        stroke="#fff"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <ellipse cx="38" cy="34" rx="9" ry="4" fill="#fff" opacity="0.7" transform="rotate(-25 38 34)" />
      <circle cx="42" cy="50" r="3.6" fill="#1e2a5a" />
      <circle cx="58" cy="50" r="3.6" fill="#1e2a5a" />
      <circle cx="43" cy="49" r="1.1" fill="#fff" />
      <circle cx="59" cy="49" r="1.1" fill="#fff" />
      <path d="M44 58 Q50 64 56 58" stroke="#1e2a5a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="35" cy="57" r="3.5" fill="#ff7eb6" opacity="0.6" />
      <circle cx="65" cy="57" r="3.5" fill="#ff7eb6" opacity="0.6" />
    </svg>
  );
}

// Dark mode mirrors the Tailwind palette (blue-700/900 turn pale, ADR-039), so the dark pack uses
// fixed navy colours instead of palette shades. Same for the card and seal below.
const PACK_BG = "bg-linear-to-br from-blue-500 via-blue-700 to-indigo-900 dark:from-[#1d3a96] dark:via-[#14297a] dark:to-[#0a1450]";

/** Reseal timeline (seconds): pack back up, card in, flap on, then the seal. */
const SEAL = { packUp: 0.55, cardIn: 1.15, flapOn: 0.85, stamp: 1.4, done: 2.05 };

type Phase = "sealed" | "opened" | "sealing";

export function HoloGiftPack({ firstName, offer }: { firstName: string; offer: WelcomeOffer }) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("sealed");
  /** Packed up again at least once: shows the gold seal sticker on the strip. */
  const [resealed, setResealed] = useState(false);
  const opened = phase === "opened";
  const sealing = phase === "sealing";
  const sealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (sealTimer.current) clearTimeout(sealTimer.current);
  }, []);
  const [pointer, setPointer] = useState<Pointer>({ x: 0.5, y: 0.5 });
  const [copied, setCopied] = useState(false);
  const progress = useMotionValue(0);
  const tearing = useRef<DOMRect | null>(null);

  const flapRotate = useTransform(progress, [0, 1], [0, 14]);
  const flapLift = useTransform(progress, [0, 1], [0, -8]);

  function open() {
    if (phase !== "sealed") return;
    animate(progress, 1, { duration: reduceMotion ? 0 : 0.15 });
    setPhase("opened");
  }

  function reseal() {
    if (phase !== "opened") return;
    progress.set(0);
    setResealed(true);
    setPhase("sealing");
    sealTimer.current = setTimeout(() => setPhase("sealed"), reduceMotion ? 0 : SEAL.done * 1000);
  }

  function copyCode() {
    void navigator.clipboard?.writeText(offer.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  }

  const tilt = `perspective(900px) rotateX(${(0.5 - pointer.y) * 16}deg) rotateY(${(pointer.x - 0.5) * 20}deg)`;
  const dur = (s: number) => (reduceMotion ? 0 : s);

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative flex h-[23rem] w-full items-center justify-center"
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse" || reduceMotion) return;
          const rect = event.currentTarget.getBoundingClientRect();
          setPointer({
            x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
            y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
          });
        }}
        onPointerLeave={() => setPointer({ x: 0.5, y: 0.5 })}
      >
        <div className="transition-transform duration-150 ease-out" style={{ transform: tilt, transformStyle: "preserve-3d" }}>
          <motion.div
            className="relative h-80 w-56"
            animate={sealing && !reduceMotion ? { scale: [1, 1, 0.95, 1.03, 1] } : { scale: 1 }}
            transition={sealing ? { duration: SEAL.done, times: [0, 0.66, 0.74, 0.86, 1] } : { duration: 0 }}
          >
            {/* The gift card, inside the pack until it's torn open. */}
            <motion.div
              className="absolute inset-x-[6%] top-[5%] bottom-[5%] z-0"
              initial={false}
              animate={
                opened
                  ? { y: ["0%", "-62%", "0%"], scale: [1, 1, 1.04] }
                  : sealing
                    ? { y: ["0%", "-62%", "-62%", "0%"], scale: [1.04, 1, 1, 1] }
                    : { y: "0%", scale: 1 }
              }
              transition={
                sealing
                  ? { duration: dur(SEAL.cardIn + 0.1), times: [0, 0.3, 0.5, 1], ease: [0.4, 0, 0.2, 1] }
                  : { duration: dur(1.25), times: [0, 0.42, 1], ease: [0.2, 0, 0, 1] }
              }
            >
              <GiftCard pointer={pointer} firstName={firstName} offer={offer} />
            </motion.div>

            {/* Pack body: drops away once the card is out. */}
            <motion.div
              // Once dropped away it's invisible but still there: no pointer events, or it covers
              // the buttons below (why "Pack it up again" didn't respond).
              className={cn(
                "absolute inset-x-0 top-[16%] bottom-0 z-10 overflow-hidden rounded-b-md shadow-card-hover",
                PACK_BG,
                opened && "pointer-events-none",
              )}
              style={{ clipPath: crimp("bottom") }}
              initial={false}
              animate={opened ? { y: 340, rotate: 10, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }}
              transition={
                sealing
                  ? { duration: dur(SEAL.packUp), ease: [0.2, 0.8, 0.3, 1] }
                  : { delay: dur(0.5), duration: dur(0.6), ease: [0.5, 0, 0.75, 0] }
              }
            >
              <Holo pointer={pointer} />
              <div className="relative flex h-full flex-col items-center justify-between px-3 pt-4 pb-6 text-center text-white">
                <p className="font-headline text-label-lg tracking-[0.2em] uppercase opacity-90">Graphene Toys</p>
                <StarMascot className="size-32 drop-shadow-[0_6px_12px_rgb(0_0_0/0.35)] motion-safe:animate-float-slow" />
                <div>
                  <p className="font-headline text-title-lg">Welcome pack</p>
                  <p className="font-body text-label-sm opacity-85">1 holo gift card inside</p>
                </div>
              </div>
            </motion.div>

            {/* Tear strip: drag across it to rip the flap off. */}
            <motion.div
              className="absolute inset-x-0 top-0 z-20 h-[16%]"
              initial={false}
              animate={opened ? { x: 90, y: -150, rotate: 35, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
              transition={
                sealing
                  ? { delay: dur(SEAL.flapOn), duration: dur(0.5), ease: [0.34, 1.56, 0.64, 1] }
                  : { duration: dur(0.55), ease: [0.2, 0, 0, 1] }
              }
            >
              <motion.div
                role="button"
                tabIndex={phase === "sealed" ? 0 : -1}
                aria-label="Tear open the gift card pack"
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    open();
                  }
                }}
                onPointerDown={(event) => {
                  if (phase !== "sealed") return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  tearing.current = event.currentTarget.getBoundingClientRect();
                }}
                onPointerMove={(event) => {
                  const rect = tearing.current;
                  if (!rect || phase !== "sealed") return;
                  progress.set(Math.min(1, Math.max(progress.get(), (event.clientX - rect.left) / rect.width)));
                  if (progress.get() >= 0.98) {
                    tearing.current = null;
                    open();
                  }
                }}
                onPointerUp={() => {
                  if (!tearing.current) return;
                  tearing.current = null;
                  if (progress.get() >= OPEN_AT) open();
                  else animate(progress, 0, { type: "spring", stiffness: 400, damping: 25 });
                }}
                style={{ rotate: flapRotate, y: flapLift, clipPath: crimp("top"), transformOrigin: "100% 100%" }}
                className={cn(
                  "relative h-full w-full cursor-grab touch-none overflow-hidden rounded-t-md select-none active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                  PACK_BG,
                )}
              >
                <Holo pointer={pointer} />
                <span className="relative flex h-full items-center justify-center gap-1.5 pt-1 font-body text-label-sm text-white/90">
                  <span className="pointer-coarse:hidden">Drag across to tear</span>
                  <span className="hidden pointer-coarse:inline">Swipe across to tear</span>
                  <span aria-hidden="true" className="motion-safe:animate-[tear-hint_1.4s_ease-in-out_infinite]">
                    →
                  </span>
                </span>
                <span aria-hidden="true" className="absolute inset-x-2 bottom-0.5 border-b-2 border-dashed border-white/50" />
                {/* Gold seal, stamped on when the pack is packed up again; tears off with the flap. */}
                {resealed && (
                  <motion.span
                    aria-hidden="true"
                    initial={reduceMotion ? false : { scale: 2.4, opacity: 0, rotate: -40 }}
                    animate={{ scale: 1, opacity: 1, rotate: -12 }}
                    transition={{ delay: dur(SEAL.stamp), type: "spring", stiffness: 520, damping: 16 }}
                    className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-200 bg-linear-to-br from-amber-300 via-amber-400 to-amber-600 font-headline text-label-sm text-amber-950 dark:border-[#fde68a] dark:from-[#fcd34d] dark:via-[#fbbf24] dark:to-[#d97706] dark:text-[#451a03] shadow-[0_2px_6px_rgb(0_0_0/0.35)]"
                  >
                    ★
                  </motion.span>
                )}
              </motion.div>
            </motion.div>

            {/* The rip, drawn as far as the tear has gone. */}
            {phase === "sealed" && (
              <svg
                aria-hidden="true"
                viewBox="0 0 100 10"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-x-0 top-[calc(16%-5px)] z-30 h-2.5 w-full"
              >
                <motion.path d={RIP_PATH} fill="none" stroke="white" strokeWidth="1.6" style={{ pathLength: progress }} />
              </svg>
            )}

            {opened && !reduceMotion && <Confetti />}
            {sealing && !reduceMotion && <SealShine />}
          </motion.div>
        </div>
      </div>

      {opened ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex items-center gap-2 rounded-full bg-light-primary px-4 py-2 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container"
          >
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? "Copied" : `Copy code ${offer.code}`}
          </button>
          <button
            type="button"
            onClick={reseal}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-body text-label-lg text-light-on-surface-variant hover:text-light-primary"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Pack it up again
          </button>
        </div>
      ) : sealing ? (
        <p className="h-9 font-body text-label-lg text-light-on-surface-variant">Sealing it up…</p>
      ) : (
        <button
          type="button"
          onClick={open}
          className="font-body text-label-lg text-light-primary underline-offset-4 hover:underline"
        >
          Or just open it
        </button>
      )}
      <p className="text-center font-body text-label-sm text-light-on-surface-variant" aria-live="polite">
        {opened
          ? `${offerSummary(offer)} Apply ${offer.code} in your bag at checkout.`
          : resealed
            ? "Sealed again. Swipe or drag across the top to open it."
            : "A welcome gift is waiting for you."}
      </p>
    </div>
  );
}

/** "Up to ₹250 off, on orders of ₹799 and above. Valid until 31 Dec." */
function offerSummary(offer: WelcomeOffer): string {
  const parts: string[] = [];
  if (offer.type === "PERCENT" && offer.maxDiscountPaise) parts.push(`Up to ${formatInr(offer.maxDiscountPaise)} off`);
  if (offer.minSubtotalPaise > 0) parts.push(`on orders of ${formatInr(offer.minSubtotalPaise)} and above`);
  if (offer.expiresAt) {
    parts.push(`valid until ${new Date(offer.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}`);
  }
  const text = parts.join(", ");
  return text ? `${text.charAt(0).toUpperCase()}${text.slice(1)}.` : "For your first order.";
}

function GiftCard({ pointer, firstName, offer }: { pointer: Pointer; firstName: string; offer: WelcomeOffer }) {
  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-lg border-2 border-white/70 bg-linear-to-br from-indigo-700 via-blue-600 to-sky-400 dark:from-[#4338ca] dark:via-[#2563eb] dark:to-[#38bdf8] p-3.5 text-white shadow-[0_18px_40px_-12px_rgb(30_40_120/0.6)]">
      <Holo pointer={pointer} strength={1.2} />
      <div className="relative flex items-start justify-between">
        <p className="font-headline text-label-sm tracking-[0.18em] uppercase">Graphene Toys</p>
        <StarMascot className="size-9" />
      </div>
      <div className="relative">
        <p className="font-body text-label-sm opacity-90">Welcome gift for {firstName}</p>
        <p className="font-headline text-[3.25rem] leading-none font-extrabold drop-shadow-[0_3px_0_rgb(30_40_120/0.45)]">
          {offer.type === "PERCENT" ? `${offer.value}%` : formatInr(offer.value)}
        </p>
        <p className="font-headline text-title-lg leading-tight">off your first order</p>
      </div>
      <div className="relative flex items-center justify-between rounded-md bg-white/20 px-2.5 py-1.5 backdrop-blur-sm">
        <span className="font-body text-label-sm opacity-90">Code</span>
        <span className="font-headline text-title-md tracking-[0.2em]">{offer.code}</span>
      </div>
    </div>
  );
}

/** Coloured dots bursting out of the pack when it opens. */
function Confetti() {
  const [bits] = useState(() =>
    Array.from({ length: 26 }, (_, i) => ({
      angle: (i / 26) * Math.PI * 2 + Math.random() * 0.3,
      distance: 110 + Math.random() * 90,
      size: 5 + Math.random() * 5,
      colour: ["#fcd34d", "#f472b6", "#7dd3fc", "#6ee7b7", "#ffffff"][i % 5],
    })),
  );
  return (
    <span aria-hidden="true" className="pointer-events-none absolute top-1/3 left-1/2 z-40">
      {bits.map((bit, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{ width: bit.size, height: bit.size, backgroundColor: bit.colour }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
          animate={{
            x: Math.cos(bit.angle) * bit.distance,
            y: [0, Math.sin(bit.angle) * bit.distance, Math.sin(bit.angle) * bit.distance + 50],
            opacity: [0, 1, 0],
            scale: 1,
          }}
          transition={{ delay: 0.35, duration: 1.2, ease: "easeOut" }}
        />
      ))}
    </span>
  );
}

/** Shine sweeping across the pack as it seals, timed to the stamp. */
function SealShine() {
  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 overflow-hidden rounded-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ delay: SEAL.stamp - 0.25, duration: 0.8, times: [0, 0.15, 0.8, 1] }}
    >
      <motion.span
        className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/70 to-transparent"
        initial={{ x: "0%" }}
        animate={{ x: "320%" }}
        transition={{ delay: SEAL.stamp - 0.25, duration: 0.75, ease: [0.4, 0, 0.2, 1] }}
      />
    </motion.span>
  );
}
