"use client";

import { Crown, Gamepad2, Hammer, Play, RotateCcw, Trophy } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

// "Crate Bonk": whack-a-mole in toy crates, with twists of our own:
// - Colour Call: one crate colour is "hot" at a time; moles bonked in it score double.
// - Plush pals pop up too. Bonking a toy costs points and breaks your combo.
// - Crowned moles are worth triple; a combo streak multiplies every hit (up to x4).
// - Keys 1-9 map to the crates (laid out like a phone keypad).
// Best score is kept in localStorage only; nothing is sent to the server.

const ROUND_SECONDS = 30;
const HOLES = 9;
const COLOUR_CALL_MS = 6000;
const BEST_KEY = "graphenetoy:crate-bonk-best";

type Crate = "sky" | "rose" | "amber";
type Kind = "mole" | "crowned" | "plush";
type Occupant = { id: number; kind: Kind; hit: boolean };
type Popup = { id: number; hole: number; text: string; tone: "good" | "great" | "bad" };
type Phase = "idle" | "playing" | "over";

const CRATES: Crate[] = ["sky", "rose", "amber", "amber", "sky", "rose", "rose", "amber", "sky"];

const CRATE_STYLES: Record<Crate, { box: string; rim: string; label: string; chip: string }> = {
  sky: { box: "bg-sky-100 border-sky-300", rim: "ring-sky-500", label: "Blue", chip: "bg-sky-100 text-light-primary border-sky-300" },
  rose: { box: "bg-rose-100 border-rose-300", rim: "ring-rose-500", label: "Red", chip: "bg-rose-100 text-light-secondary border-rose-300" },
  amber: { box: "bg-amber-100 border-amber-400", rim: "ring-amber-500", label: "Yellow", chip: "bg-amber-100 text-amber-800 border-amber-400" },
};

const BADGES = [
  { score: 150, name: "Bronze Bonker", className: "text-amber-700" },
  { score: 300, name: "Silver Smasher", className: "text-slate-500" },
  { score: 500, name: "Golden Mallet", className: "text-amber-500" },
] as const;

function randomItem<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function MoleArcade() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [holes, setHoles] = useState<(Occupant | null)[]>(() => Array(HOLES).fill(null));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [combo, setCombo] = useState(0);
  const [hotCrate, setHotCrate] = useState<Crate>("sky");
  const [popups, setPopups] = useState<Popup[]>([]);
  const [bonked, setBonked] = useState<number | null>(null);

  const holesRef = useRef(holes);
  const comboRef = useRef(0);
  const scoreRef = useRef(0);
  const hotRef = useRef<Crate>("sky");
  const nextId = useRef(1);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const startedAt = useRef(0);

  const later = useCallback((fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  }, []);

  const updateHoles = useCallback((fn: (current: (Occupant | null)[]) => (Occupant | null)[]) => {
    holesRef.current = fn(holesRef.current);
    setHoles(holesRef.current);
  }, []);

  const setComboValue = (value: number) => {
    comboRef.current = value;
    setCombo(value);
  };

  const addPopup = useCallback(
    (hole: number, text: string, tone: Popup["tone"]) => {
      const id = nextId.current++;
      setPopups((current) => [...current, { id, hole, text, tone }]);
      later(() => setPopups((current) => current.filter((popup) => popup.id !== id)), 700);
    },
    [later],
  );

  // Best score lives in localStorage, so read it after mount (server render has no storage).
  useEffect(() => {
    const stored = Number(window.localStorage.getItem(BEST_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is client-only
    if (Number.isFinite(stored) && stored > 0) setBest(stored);
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Round clock, colour call and spawner.
  useEffect(() => {
    if (phase !== "playing") return;

    const clock = setInterval(() => {
      setTimeLeft((current) => Math.max(0, current - 1));
    }, 1000);

    const caller = setInterval(() => {
      const next = randomItem((["sky", "rose", "amber"] as const).filter((c) => c !== hotRef.current));
      hotRef.current = next;
      setHotCrate(next);
    }, COLOUR_CALL_MS);

    let stopped = false;
    const spawn = () => {
      if (stopped) return;
      const elapsed = (Date.now() - startedAt.current) / 1000;
      const empty = holesRef.current.flatMap((occupant, i) => (occupant ? [] : [i]));
      if (empty.length > 0) {
        const hole = randomItem(empty);
        const roll = Math.random();
        const kind: Kind = roll < 0.2 ? "plush" : roll < 0.28 ? "crowned" : "mole";
        const id = nextId.current++;
        updateHoles((current) => current.map((o, i) => (i === hole ? { id, kind, hit: false } : o)));

        const upTime = Math.max(520, 1150 - elapsed * 18);
        later(() => {
          const occupant = holesRef.current[hole];
          if (!occupant || occupant.id !== id) return;
          // A mole that escapes breaks the streak; a plush left alone is the right call.
          if (!occupant.hit && occupant.kind !== "plush") setComboValue(0);
          updateHoles((current) => current.map((o, i) => (i === hole && o?.id === id ? null : o)));
        }, upTime);
      }
      later(spawn, Math.max(330, 820 - elapsed * 16));
    };
    later(spawn, 400);

    return () => {
      stopped = true;
      clearInterval(clock);
      clearInterval(caller);
    };
  }, [phase, later, updateHoles]);

  // End of round.
  useEffect(() => {
    if (phase !== "playing" || timeLeft > 0) return;
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    const final = scoreRef.current;
    holesRef.current = Array(HOLES).fill(null);
    setHoles(holesRef.current);
    setPopups([]);
    setPhase("over");
    if (final > best) {
      setBest(final);
      setIsNewBest(true);
      window.localStorage.setItem(BEST_KEY, String(final));
    }
  }, [phase, timeLeft, best]);

  const start = () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    holesRef.current = Array(HOLES).fill(null);
    setHoles(holesRef.current);
    scoreRef.current = 0;
    setScore(0);
    setComboValue(0);
    setTimeLeft(ROUND_SECONDS);
    setPopups([]);
    setIsNewBest(false);
    const firstHot = randomItem(["sky", "rose", "amber"] as const);
    hotRef.current = firstHot;
    setHotCrate(firstHot);
    startedAt.current = Date.now();
    setPhase("playing");
  };

  const addScore = (points: number) => {
    scoreRef.current = Math.max(0, scoreRef.current + points);
    setScore(scoreRef.current);
  };

  const whack = (hole: number) => {
    if (phase !== "playing") return;
    setBonked(hole);
    later(() => setBonked((current) => (current === hole ? null : current)), 260);

    const occupant = holesRef.current[hole];
    if (!occupant || occupant.hit) {
      setComboValue(0);
      return;
    }

    updateHoles((current) => current.map((o, i) => (i === hole ? { ...o!, hit: true } : o)));
    later(() => updateHoles((current) => current.map((o, i) => (i === hole && o?.id === occupant.id ? null : o))), 280);

    if (occupant.kind === "plush") {
      setComboValue(0);
      addScore(-15);
      addPopup(hole, "-15 not the plush!", "bad");
      return;
    }

    const nextCombo = comboRef.current + 1;
    setComboValue(nextCombo);
    const multiplier = Math.min(4, 1 + Math.floor(nextCombo / 3));
    const hot = CRATES[hole] === hotRef.current ? 2 : 1;
    const base = occupant.kind === "crowned" ? 30 : 10;
    const points = base * multiplier * hot;
    addScore(points);
    addPopup(hole, `+${points}${hot > 1 ? " hot!" : ""}`, occupant.kind === "crowned" || hot > 1 ? "great" : "good");
  };

  // Keys 1-9 bonk crates, phone-keypad layout (1 is top-left).
  const whackRef = useRef(whack);
  useEffect(() => {
    whackRef.current = whack;
  });
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      const n = Number(event.key);
      if (Number.isInteger(n) && n >= 1 && n <= 9) {
        event.preventDefault();
        whackRef.current(n - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  const multiplier = Math.min(4, 1 + Math.floor(combo / 3));
  const shownScore = phase === "idle" ? best : score;
  const hotStyle = CRATE_STYLES[hotCrate];

  return (
    <section
      id="crate-bonk"
      aria-label="Crate Bonk mini game"
      className="mx-auto max-w-7xl px-gutter-md pt-section-lg lg:px-page-margin"
    >
      <div className="grid grid-cols-1 items-center gap-8 rounded-xl border border-amber-300/80 bg-linear-to-r from-amber-50 via-rose-50/70 to-sky-50 p-6 lg:grid-cols-12 lg:p-10">
        {/* Board */}
        <div className="order-2 lg:order-1 lg:col-span-7">
          <div className="relative rounded-xl border-2 border-white bg-light-surface-container-lowest/70 p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 font-mono text-mono-md">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors duration-200",
                  phase === "playing" ? hotStyle.chip : "border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant",
                )}
              >
                {phase === "playing" ? `Colour call: ${hotStyle.label} crates x2` : "Colour call starts with the round"}
              </span>
              <span className="inline-flex items-center gap-3 text-light-on-surface">
                <span aria-label={`${timeLeft} seconds left`}>⏱ {timeLeft}s</span>
                <span className={cn(combo >= 3 ? "text-light-secondary" : "text-light-on-surface-variant")}>
                  Combo x{multiplier}
                </span>
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
              <div
                className="h-full rounded-full bg-light-secondary transition-[width] duration-1000 ease-linear"
                style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }}
              />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 sm:gap-4">
              {holes.map((occupant, i) => {
                const crate = CRATE_STYLES[CRATES[i]];
                const isHot = phase === "playing" && CRATES[i] === hotCrate;
                const status = occupant ? (occupant.kind === "plush" ? "plush pal, do not bonk" : occupant.kind === "crowned" ? "crowned mole" : "mole") : "empty";
                return (
                  <button
                    key={i}
                    type="button"
                    onPointerDown={(event) => {
                      event.preventDefault();
                      whack(i);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        whack(i);
                      }
                    }}
                    disabled={phase !== "playing"}
                    aria-label={`Crate ${i + 1}, ${crate.label}: ${status}`}
                    className={cn(
                      "relative aspect-square touch-manipulation overflow-hidden rounded-lg border-2 select-none transition-shadow duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary disabled:cursor-default",
                      phase === "playing" && "cursor-crosshair",
                      crate.box,
                      isHot && cn("ring-4 ring-offset-2 ring-offset-light-surface-container-lowest", crate.rim),
                      bonked === i && "animate-bonk",
                    )}
                  >
                    {/* Crate slats */}
                    <span aria-hidden="true" className="absolute inset-x-0 top-1/3 h-0.5 bg-white/70" />
                    <span aria-hidden="true" className="absolute top-2 left-2 font-mono text-[11px] text-light-on-surface-variant/70">
                      {i + 1}
                    </span>
                    {/* Hole */}
                    <span aria-hidden="true" className="absolute inset-x-[12%] bottom-[10%] h-[22%] rounded-[50%] bg-[#3b2618]/85" />
                    {/* Critter rises out of the hole */}
                    <span aria-hidden="true" className="absolute inset-x-[14%] top-[8%] bottom-[20%] overflow-hidden">
                      <span
                        className={cn(
                          "absolute inset-0 flex items-end justify-center transition-transform duration-150 ease-out motion-reduce:transition-none",
                          occupant ? "translate-y-0" : "translate-y-full",
                        )}
                      >
                        {occupant ? <Critter kind={occupant.kind} hit={occupant.hit} /> : null}
                      </span>
                    </span>
                    {/* Front lip of the hole, so the critter looks like it's inside */}
                    <span aria-hidden="true" className="absolute inset-x-[10%] bottom-[6%] h-[12%] rounded-b-[50%] border-t-4 border-[#5a3a22]/60" />
                    {popups
                      .filter((popup) => popup.hole === i)
                      .map((popup) => (
                        <span
                          key={popup.id}
                          aria-hidden="true"
                          className={cn(
                            "pointer-events-none absolute top-1/3 left-1/2 z-10 animate-score-float rounded-full px-2 py-0.5 font-mono text-mono-md whitespace-nowrap shadow-sm",
                            popup.tone === "bad" && "bg-light-secondary text-light-on-secondary",
                            popup.tone === "good" && "bg-light-inverse-surface text-light-inverse-on-surface",
                            popup.tone === "great" && "bg-amber-400 text-amber-950",
                          )}
                        >
                          {popup.text}
                        </span>
                      ))}
                  </button>
                );
              })}
            </div>

            {phase !== "playing" ? (
              <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-light-surface-container-lowest/75 backdrop-blur-[2px]">
                <div className="flex flex-col items-center gap-3 px-6 text-center">
                  {phase === "over" ? (
                    <>
                      <p className="font-mono text-mono-md text-light-on-surface-variant">Time&apos;s up!</p>
                      <p className="font-headline text-headline-lg-mobile text-light-on-surface lg:text-headline-lg">
                        {score} points
                      </p>
                      {isNewBest ? (
                        <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-200 px-3 py-1 font-mono text-mono-md text-amber-950">
                          <Crown className="size-4" aria-hidden="true" /> New high score!
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="max-w-xs font-body text-body-md text-light-on-surface-variant">
                      Bonk the brown moles. Leave the plush pals alone.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={start}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-light-secondary px-6 py-3 font-body text-label-lg text-light-on-secondary shadow-sm transition-colors duration-[120ms] hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary focus-visible:ring-offset-2 active:scale-95"
                  >
                    {phase === "over" ? <RotateCcw className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
                    {phase === "over" ? "Play again" : "Start bonking"}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* Copy + scoreboard */}
        <div className="order-1 flex flex-col items-start gap-4 lg:order-2 lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/70 px-3.5 py-1 font-mono text-mono-md text-amber-950">
            <Gamepad2 className="size-4" aria-hidden="true" />
            Play Break
          </span>
          <h2 className="font-headline text-headline-lg-mobile text-balance text-light-on-surface lg:text-headline-lg">
            Crate Bonk: the moles got into the toy crates!
          </h2>
          <p className="max-w-prose font-body text-body-md text-pretty text-light-on-surface-variant">
            30 seconds. Bonk moles for points, and chain hits to build your combo up to x4. Moles in the
            called-out colour score double, and crowned moles score triple. Bonk a plush pal and you lose
            15 points. Use a mouse, a tap or keys 1–9.
          </p>

          <div className="grid w-full max-w-sm grid-cols-2 gap-3" aria-live="polite">
            <div className="rounded-lg border border-sky-300 bg-light-surface-container-lowest px-4 py-3">
              <p className="font-mono text-mono-md text-light-on-surface-variant">{phase === "idle" ? "Best" : "Score"}</p>
              <p className="font-headline text-headline-md text-light-on-surface">{shownScore}</p>
            </div>
            <div className="rounded-lg border border-amber-400 bg-light-surface-container-lowest px-4 py-3">
              <p className="inline-flex items-center gap-1 font-mono text-mono-md text-light-on-surface-variant">
                <Trophy className="size-3.5 text-amber-600" aria-hidden="true" /> High score
              </p>
              <p className="font-headline text-headline-md text-light-on-surface">{Math.max(best, phase === "playing" ? score : 0)}</p>
            </div>
          </div>

          <ul className="flex flex-wrap gap-2" aria-label="Badges">
            {BADGES.map((badge) => {
              const earned = Math.max(best, score) >= badge.score;
              return (
                <li
                  key={badge.name}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-mono-md transition-colors duration-200",
                    earned
                      ? "border-amber-400 bg-light-surface-container-lowest text-light-on-surface"
                      : "border-dashed border-light-outline-variant text-light-on-surface-variant/70",
                  )}
                >
                  <Hammer className={cn("size-3.5", earned ? badge.className : "opacity-50")} aria-hidden="true" />
                  {badge.name} · {badge.score}
                  <span className="sr-only">{earned ? "earned" : "not earned yet"}</span>
                </li>
              );
            })}
          </ul>
          <p className="font-mono text-[11px] text-light-on-surface-variant/80">
            Just for fun. Your high score stays on this device.
          </p>
        </div>
      </div>
    </section>
  );
}

// Brown mole (optionally crowned), or a pink bunny plush decoy. Hit state: dizzy eyes.
function Critter({ kind, hit }: { kind: Kind; hit: boolean }) {
  if (kind === "plush") {
    return (
      <svg viewBox="0 0 100 100" className={cn("h-full w-auto", hit && "rotate-12")}>
        <ellipse cx="34" cy="22" rx="9" ry="20" fill="#f9a8c4" stroke="#e1709a" strokeWidth="2" />
        <ellipse cx="66" cy="22" rx="9" ry="20" fill="#f9a8c4" stroke="#e1709a" strokeWidth="2" />
        <ellipse cx="34" cy="24" rx="4" ry="13" fill="#fde2ec" />
        <ellipse cx="66" cy="24" rx="4" ry="13" fill="#fde2ec" />
        <rect x="18" y="36" width="64" height="70" rx="30" fill="#f9a8c4" stroke="#e1709a" strokeWidth="2" />
        <path d="M50 40 v60" stroke="#e1709a" strokeWidth="1.5" strokeDasharray="3 3" />
        {hit ? (
          <>
            <path d="M33 54 l8 8 M41 54 l-8 8 M59 54 l8 8 M67 54 l-8 8" stroke="#3b2618" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="50" cy="76" rx="6" ry="5" fill="#3b2618" />
          </>
        ) : (
          <>
            <circle cx="37" cy="58" r="4.5" fill="#3b2618" />
            <circle cx="63" cy="58" r="4.5" fill="#3b2618" />
            <path d="M44 72 q6 6 12 0" stroke="#3b2618" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </>
        )}
        <circle cx="28" cy="68" r="5" fill="#fb7185" opacity="0.5" />
        <circle cx="72" cy="68" r="5" fill="#fb7185" opacity="0.5" />
      </svg>
    );
  }

  return <Mole crowned={kind === "crowned"} hit={hit} />;
}

function Mole({ crowned, hit }: { crowned: boolean; hit: boolean }) {
  const shadeId = useId();
  return (
    <svg viewBox="0 0 100 100" className={cn("h-full w-auto", hit && "-rotate-6")}>
      {crowned ? (
        <path d="M30 22 l8 -14 l12 10 l12 -10 l8 14 z" fill="#fbbf24" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />
      ) : null}
      {/* Body */}
      <rect x="16" y="20" width="68" height="90" rx="34" fill="#8b5a2b" />
      <rect x="16" y="20" width="68" height="90" rx="34" fill={`url(#${shadeId})`} />
      {/* Ears */}
      <circle cx="22" cy="40" r="7" fill="#6b4423" />
      <circle cx="78" cy="40" r="7" fill="#6b4423" />
      {/* Belly */}
      <ellipse cx="50" cy="88" rx="22" ry="20" fill="#c49a6c" />
      {/* Eyes */}
      {hit ? (
        <path d="M31 44 l9 9 M40 44 l-9 9 M60 44 l9 9 M69 44 l-9 9" stroke="#2a1a0e" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <>
          <circle cx="36" cy="48" r="5" fill="#2a1a0e" />
          <circle cx="64" cy="48" r="5" fill="#2a1a0e" />
          <circle cx="37.5" cy="46.5" r="1.6" fill="#ffffff" />
          <circle cx="65.5" cy="46.5" r="1.6" fill="#ffffff" />
        </>
      )}
      {/* Snout, nose, teeth */}
      <ellipse cx="50" cy="63" rx="15" ry="11" fill="#d8b48a" />
      <ellipse cx="50" cy="58" rx="6" ry="4.5" fill="#f472b6" />
      <rect x="45.5" y="68" width="4" height="6" rx="1" fill="#ffffff" />
      <rect x="50.5" y="68" width="4" height="6" rx="1" fill="#ffffff" />
      {/* Whiskers */}
      <path d="M34 62 h-12 M34 66 l-11 3 M66 62 h12 M66 66 l11 3" stroke="#2a1a0e" strokeWidth="1.5" strokeLinecap="round" />
      {hit ? (
        <g fill="#fbbf24">
          <path d="M18 18 l2 5 l5 1 l-4 3 l1 5 l-4 -3 l-4 3 l1 -5 l-4 -3 l5 -1 z" />
          <path d="M80 12 l2 5 l5 1 l-4 3 l1 5 l-4 -3 l-4 3 l1 -5 l-4 -3 l5 -1 z" />
        </g>
      ) : null}
      <defs>
        <linearGradient id={shadeId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>
      </defs>
    </svg>
  );
}
