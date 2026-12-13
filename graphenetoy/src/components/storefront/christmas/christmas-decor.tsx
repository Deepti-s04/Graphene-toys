// Christmas test theme (ADR-031). Landing page: ChristmasDecor. Every other page with the
// site header: ChristmasPageBand + ChristmasPageDecor (ADR-036), switched by CHRISTMAS_PAGES. Decorations are purely visual
// (aria-hidden, no pointer events). The pseudo-random snow and twinkles render in the browser
// only (AfterHydration), so they can never cause a hydration mismatch. Styles: src/app/christmas.css. Turn off with CHRISTMAS_THEME in
// src/app/(store)/page.tsx; delete this folder and christmas.css to remove it for good.

/** Snow, corner tree and the short red band on pages other than the landing page (ADR-036). */
export const CHRISTMAS_PAGES = true;

// The string of lights keeps its multicolour bulbs (owner request).
const BULB_COLORS = ["#E11D2E", "#F5B700", "#16A34A", "#2563EB", "#F472B6"];

import { AfterHydration } from "./after-hydration";

// Cheap deterministic "random" so server and browser agree. Integer-only hash (Math.imul,
// unsigned shifts): identical in every JS engine, unlike Math.sin, whose last bits can differ
// between Node and the browser (that caused hydration mismatches). Rounded to 4 decimals so the
// numbers React writes into the HTML match too.
function rand(seed: number) {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return Math.round(((h >>> 0) / 4294967296) * 10000) / 10000;
}

/** A string of twinkling lights hanging across the top of the window. */
function Lights() {
  const segments = 32;
  return (
    <div className="xmas-lights" aria-hidden="true">
      {Array.from({ length: segments }, (_, s) => (
        <svg key={s} viewBox="0 0 80 30" className="xmas-lights-seg">
          <path d="M0 3 Q40 21 80 3" stroke="#1F3A2A" strokeWidth="1.4" fill="none" />
          {[
            [13, 8],
            [40, 12],
            [67, 8],
          ].map(([x, y], b) => {
            const color = BULB_COLORS[(s * 3 + b) % BULB_COLORS.length];
            return (
              <g key={b}>
                <rect x={x - 1.6} y={y - 1} width="3.2" height="3.4" rx="0.6" fill="#1F3A2A" />
                <ellipse
                  className="xmas-bulb"
                  style={{ animationDelay: `${((s * 3 + b) % 7) * 0.35}s`, color }}
                  cx={x}
                  cy={y + 7}
                  rx="3"
                  ry="4.6"
                  fill={color}
                />
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
}

/** Two golden bells with a red bow, swinging. */
export function Bells({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 64 60" className={`xmas-bells ${className}`} aria-hidden="true">
      <path d="M32 2 V12" stroke="#5E0505" strokeWidth="1.5" />
      <g className="xmas-bell-l">
        <path d="M20 18 C12 18 11 30 9 40 H31 C29 30 28 18 20 18 Z" fill="#E3B35B" stroke="#B7791F" strokeWidth="1" />
        <rect x="7" y="39" width="26" height="4" rx="2" fill="#D69E2E" />
        <circle cx="20" cy="45.5" r="3" fill="#B7791F" />
        <path d="M14 24 C14 21 16 20 18 20" stroke="#FFF3C4" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </g>
      <g className="xmas-bell-r">
        <path d="M44 18 C36 18 35 30 33 40 H55 C53 30 52 18 44 18 Z" fill="#E3B35B" stroke="#B7791F" strokeWidth="1" />
        <rect x="31" y="39" width="26" height="4" rx="2" fill="#D69E2E" />
        <circle cx="44" cy="45.5" r="3" fill="#B7791F" />
        <path d="M38 24 C38 21 40 20 42 20" stroke="#FFF3C4" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </g>
      {/* Bow */}
      <path d="M32 14 C24 6 18 12 22 17 C25 20 30 17 32 14 Z" fill="#C8102E" />
      <path d="M32 14 C40 6 46 12 42 17 C39 20 34 17 32 14 Z" fill="#C8102E" />
      <path d="M31 15 L26 26 M33 15 L38 26" stroke="#C8102E" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="32" cy="14.5" r="2.6" fill="#A00D24" />
    </svg>
  );
}

/** Decorated tree with a twinkling star and blinking ornaments. */
function Tree({ className }: { className: string }) {
  const ornaments = [
    [24, 30, "#FFFFFF"],
    [36, 36, "#E3B35B"],
    [20, 46, "#FFFFFF"],
    [40, 50, "#FFFFFF"],
    [30, 56, "#E3B35B"],
    [16, 62, "#E3B35B"],
    [44, 64, "#FFFFFF"],
    [28, 42, "#FFFFFF"],
  ] as const;
  return (
    <svg viewBox="0 0 60 84" className={`xmas-tree ${className}`} aria-hidden="true">
      <rect x="26" y="70" width="8" height="10" rx="1" fill="#7A4B23" />
      <path d="M30 8 L48 34 H12 Z" fill="#3FA266" />
      <path d="M30 20 L54 52 H6 Z" fill="#2E8B57" />
      <path d="M30 34 L58 72 H2 Z" fill="#1F6B3F" />
      <path d="M14 46 Q30 54 46 42 M9 64 Q30 72 52 58" stroke="#E3B35B" strokeWidth="1.4" fill="none" strokeDasharray="2 2" />
      {ornaments.map(([x, y, color], i) => (
        <circle key={i} cx={x} cy={y} r="2.6" fill={color} className="xmas-ornament" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
      <path
        className="xmas-star"
        d="M30 0 L32.4 5.6 L38.4 6 L33.8 9.8 L35.3 15.6 L30 12.4 L24.7 15.6 L26.2 9.8 L21.6 6 L27.6 5.6 Z"
        fill="#E3B35B"
      />
    </svg>
  );
}

/** A little wooden cart piled with presents. */
function GiftCart({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 90 60" className={`xmas-cart ${className}`} aria-hidden="true">
      <rect x="14" y="12" width="20" height="18" rx="1.5" fill="#E8140F" />
      <rect x="22.5" y="12" width="3" height="18" fill="#E3B35B" />
      <rect x="14" y="19.5" width="20" height="3" fill="#E3B35B" />
      <rect x="36" y="4" width="22" height="26" rx="1.5" fill="#FFFFFF" stroke="#D9EAF6" />
      <rect x="45.5" y="4" width="3" height="26" fill="#C20500" />
      <path d="M47 4 C40 -3 36 3 42 5 Z M47 4 C54 -3 58 3 52 5 Z" fill="#C20500" />
      <rect x="60" y="16" width="16" height="14" rx="1.5" fill="#E3B35B" />
      <rect x="66.5" y="16" width="3" height="14" fill="#8E0909" />
      <path d="M8 30 H80 L74 44 H14 Z" fill="#9A5B2B" />
      <path d="M12 34 H78" stroke="#7A4B23" strokeWidth="1.2" />
      <path d="M80 32 L88 24" stroke="#7A4B23" strokeWidth="2.6" strokeLinecap="round" />
      <g className="xmas-wheel" style={{ transformOrigin: "24px 48px" }}>
        <circle cx="24" cy="48" r="7" fill="#3B2412" />
        <path d="M24 41 V55 M17 48 H31" stroke="#C8A27A" strokeWidth="1.4" />
      </g>
      <g className="xmas-wheel" style={{ transformOrigin: "64px 48px" }}>
        <circle cx="64" cy="48" r="7" fill="#3B2412" />
        <path d="M64 41 V55 M57 48 H71" stroke="#C8A27A" strokeWidth="1.4" />
      </g>
    </svg>
  );
}

/** Falling snow over the whole page. */
function Snow() {
  return (
    <AfterHydration>
      <div className="xmas-snow" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => {
        const size = 4 + Math.round(rand(i) * 8);
        return (
          <span
            key={i}
            className={i % 4 === 0 ? "xmas-flake xmas-flake-star" : "xmas-flake"}
            style={{
              left: `${(rand(i + 100) * 100).toFixed(2)}%`,
              width: size,
              height: size,
              fontSize: size + 6,
              animationDuration: `${(9 + rand(i + 200) * 10).toFixed(1)}s, ${(2.5 + rand(i + 300) * 3).toFixed(1)}s`,
              animationDelay: `-${(rand(i + 400) * 18).toFixed(1)}s, 0s`,
              opacity: (0.55 + rand(i + 500) * 0.4).toFixed(2),
            }}
          >
            {i % 4 === 0 ? "❅" : null}
          </span>
        );
      })}
      </div>
    </AfterHydration>
  );
}

export function ChristmasDecor() {
  return (
    <>
      <Lights />
      <Snow />
      <div className="xmas-corner" aria-hidden="true">
        <Tree className="h-24 w-auto" />
        <GiftCart className="h-12 w-auto" />
        <Tree className="h-16 w-auto" />
      </div>
    </>
  );
}

/** Snow and the corner tree + gift cart, for pages other than the landing page. */
export function ChristmasPageDecor() {
  return (
    <>
      <Snow />
      <div className="xmas-corner" aria-hidden="true">
        <Tree className="h-20 w-auto" />
        <GiftCart className="h-10 w-auto" />
      </div>
    </>
  );
}

/** One paper-cut pine: three green tiers and a snowy tip. */
function Pine({ x, h, shade }: { x: number; h: number; shade: number }) {
  const greens = [
    ["#4FAE72", "#2E8B57", "#1E6B38"],
    ["#3FA266", "#2A7F4F", "#185A2F"],
  ][shade];
  const w = h * 0.62;
  const base = 140;
  const top = base - h;
  return (
    <g>
      <rect x={x - h * 0.05} y={base - h * 0.14} width={h * 0.1} height={h * 0.14} fill="#5B3418" />
      <path d={`M${x} ${top} L${x + w * 0.32} ${top + h * 0.36} H${x - w * 0.32} Z`} fill={greens[0]} />
      <path d={`M${x} ${top + h * 0.18} L${x + w * 0.42} ${top + h * 0.62} H${x - w * 0.42} Z`} fill={greens[1]} />
      <path d={`M${x} ${top + h * 0.38} L${x + w * 0.5} ${top + h * 0.88} H${x - w * 0.5} Z`} fill={greens[2]} />
      <path d={`M${x} ${top} L${x + w * 0.1} ${top + h * 0.11} H${x - w * 0.1} Z`} fill="#FFFFFF" opacity="0.9" />
    </g>
  );
}

/**
 * A short version of the landing hero's red sky (same gradient) for every other page. It starts
 * at the very top, under the see-through navbar (pulled up by the header's height,
 * --site-header-h), with gold and white twinkles, short green pines at both ends (below the
 * navbar's content), and a snowy ground that fades into the page.
 */
export function ChristmasPageBand() {
  // Pines clustered at both ends so the middle stays calm. viewBox is 1200 × 160.
  // Short enough to stay below the navbar's content (owner request).
  const pines = [
    { x: 34, h: 62, shade: 0 },
    { x: 92, h: 82, shade: 1 },
    { x: 152, h: 54, shade: 0 },
    { x: 210, h: 70, shade: 1 },
    { x: 266, h: 46, shade: 0 },
    { x: 320, h: 36, shade: 1 },
    { x: 880, h: 34, shade: 1 },
    { x: 936, h: 48, shade: 0 },
    { x: 992, h: 72, shade: 1 },
    { x: 1050, h: 56, shade: 0 },
    { x: 1108, h: 84, shade: 1 },
    { x: 1166, h: 60, shade: 0 },
  ];
  return (
    <div
      aria-hidden="true"
      className="xmas-band pointer-events-none relative -mt-[var(--site-header-h,72px)] h-[calc(var(--site-header-h,72px)+5.5rem)] overflow-hidden md:h-[calc(var(--site-header-h,72px)+7.5rem)]"
    >
      {/* Twinkles across the whole sky (browser only, see AfterHydration). */}
      <AfterHydration>
      <svg viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        {Array.from({ length: 30 }, (_, i) => (
          <circle
            key={i}
            className="xmas-ornament"
            cx={(rand(i + 700) * 1200).toFixed(1)}
            cy={(6 + rand(i + 800) * 90).toFixed(1)}
            r={(0.8 + rand(i + 900) * 1.6).toFixed(2)}
            fill={i % 3 === 0 ? "#E3B35B" : "#FFFFFF"}
            opacity={(0.5 + rand(i + 1000) * 0.5).toFixed(2)}
            style={{ animationDelay: `${(rand(i + 1100) * 2).toFixed(2)}s` }}
          />
        ))}
      </svg>
      </AfterHydration>
      {/* Pines, pinned to each edge so phones show them too (a single cropped SVG lost them).
          Phones: only the four outermost pines per side, drawn bigger (narrower viewBox). */}
      {[
        { view: "0 0 240 160", side: "left-0", align: "xMinYMax", screen: "md:hidden", keep: (x: number) => x < 240 },
        { view: "960 0 240 160", side: "right-0", align: "xMaxYMax", screen: "md:hidden", keep: (x: number) => x > 960 },
        { view: "0 0 360 160", side: "left-0", align: "xMinYMax", screen: "max-md:hidden", keep: (x: number) => x < 600 },
        { view: "840 0 360 160", side: "right-0", align: "xMaxYMax", screen: "max-md:hidden", keep: (x: number) => x >= 600 },
      ].map(({ view, side, align, screen, keep }) => (
        <svg
          key={view}
          viewBox={view}
          preserveAspectRatio={`${align} meet`}
          className={`absolute bottom-0 h-full w-[48%] md:w-auto ${side} ${screen}`}
        >
          {pines.filter((pine) => keep(pine.x)).map((pine) => (
            <Pine key={pine.x} {...pine} />
          ))}
        </svg>
      ))}
      {/* Snowy ground, then the page colour. */}
      <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d="M0 138 Q150 124 300 136 T600 134 T900 138 T1200 130 V160 H0 Z" fill="#FFFFFF" className="xmas-ground" />
        <path d="M0 148 Q200 140 400 148 T800 146 T1200 144 V160 H0 Z" fill="var(--ds-surface)" />
      </svg>
    </div>
  );
}
