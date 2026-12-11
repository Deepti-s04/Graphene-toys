import { Bells } from "./christmas-decor";

// Christmas backdrop behind the landing hero and the transparent navbar (ADR-031), in the style
// of the owner's reference (bedimcode "responsive-christmas-website-4"): deep red sky, clouds,
// red paper-cut mountains, a big layered red tree with a gold star, white and gold houses, icy
// pines, snowy hills, and a white sleigh with leaping reindeer that glides in and then floats.
// The reference repo has no licence, so nothing is copied from it: every shape is drawn here;
// only the look and colours (hsl(1 100% 38%) red, white, gold) are matched.

const RED_LIGHT = "#E8140F";
const RED_DARK = "#8E0909";
const GREEN_LIGHT = "#2E8B57";
const GREEN_DARK = "#14512B";
const GOLD = "#E3B35B";
const GOLD_DARK = "#C9953E";
const WINDOW = "#8E0909";
const ICE = "#D9EAF6";

function Peak({ x, top, width, base = 520, light = RED_LIGHT, dark = RED_DARK }: {
  x: number; top: number; width: number; base?: number; light?: string; dark?: string;
}) {
  return (
    <g>
      <path d={`M${x} ${top} L${x - width / 2} ${base} H${x} Z`} fill={light} />
      <path d={`M${x} ${top} L${x + width / 2} ${base} H${x} Z`} fill={dark} />
    </g>
  );
}

/** One scalloped pine tier as left/right halves. */
function tier(cx: number, top: number, bottom: number, half: number, waves = 3) {
  const step = half / waves;
  let left = `M${cx} ${top} L${cx - half} ${bottom}`;
  let right = `M${cx} ${top} L${cx + half} ${bottom}`;
  for (let i = 0; i < waves; i++) {
    const l = cx - half + i * step;
    const r = cx + half - i * step;
    left += ` Q${l + step / 2} ${bottom + 14} ${l + step} ${bottom}`;
    right += ` Q${r - step / 2} ${bottom + 14} ${r - step} ${bottom}`;
  }
  return { left: `${left} Z`, right: `${right} Z` };
}

function Pine({ cx, top, height, half, light, dark, tiers = 3 }: {
  cx: number;
  top: number;
  height: number;
  half: number;
  light: string;
  dark: string;
  tiers?: number;
}) {
  const step = height / (tiers + 0.6);
  return (
    <g>
      <rect x={cx - half * 0.07} y={top + height - step * 0.4} width={half * 0.14} height={step * 0.9} fill={dark} />
      {Array.from({ length: tiers }, (_, i) => {
        const t = tier(cx, top + i * step * 0.75, top + step * (i + 1.1), half * (0.55 + (0.45 * (i + 1)) / tiers));
        return (
          <g key={i}>
            <path d={t.left} fill={light} />
            <path d={t.right} fill={dark} />
          </g>
        );
      })}
    </g>
  );
}

function House({ x, base, width, height, body, roof, chimney = true }: {
  x: number;
  base: number;
  width: number;
  height: number;
  body: string;
  roof: string;
  chimney?: boolean;
}) {
  const top = base - height;
  const peak = top - width * 0.42;
  const cols = width > 100 ? 2 : 1;
  return (
    <g>
      {chimney && (
        <>
          <rect x={x + width * 0.62} y={peak + width * 0.08} width={width * 0.14} height={width * 0.42} fill="#FFFFFF" />
          <rect x={x + width * 0.59} y={peak + width * 0.04} width={width * 0.2} height={width * 0.08} rx="3" fill="#FFFFFF" />
        </>
      )}
      <path d={`M${x + 4} ${top + 2} L${x + width / 2} ${peak + 8} L${x + width - 4} ${top + 2} V${base} H${x + 4} Z`} fill={body} />
      <path
        d={`M${x - 8} ${top + 10} L${x + width / 2} ${peak} L${x + width + 8} ${top + 10}`}
        stroke={roof}
        strokeWidth={width * 0.11}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path d={`M${x + width / 2 - 6} ${top + 4} V${top - 10} A6 6 0 0 1 ${x + width / 2 + 6} ${top - 10} V${top + 4} Z`} fill={WINDOW} />
      {Array.from({ length: cols }, (_, c) => {
        const wx = cols === 1 ? x + width / 2 - 12 : x + width * (c === 0 ? 0.14 : 0.58);
        const wy = top + height * 0.25;
        return (
          <g key={c} fill={WINDOW}>
            <rect x={wx} y={wy} width="11" height="11" />
            <rect x={wx + 13} y={wy} width="11" height="11" />
            <rect x={wx} y={wy + 13} width="11" height="11" />
            <rect x={wx + 13} y={wy + 13} width="11" height="11" />
          </g>
        );
      })}
      <path d={`M${x + width / 2 - 9} ${base} V${base - 20} A9 9 0 0 1 ${x + width / 2 + 9} ${base - 20} V${base} Z`} fill={WINDOW} />
    </g>
  );
}

function Cloud({ x, y, scale = 1, className }: { x: number; y: number; scale?: number; className: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={className}>
        <path d="M0 40 A20 20 0 0 1 14 12 A26 26 0 0 1 62 6 A22 22 0 0 1 104 26 A16 16 0 0 1 112 40 Z" fill="#FFFFFF" />
        <path d="M62 6 A22 22 0 0 1 104 26 A16 16 0 0 1 112 40 H70 Z" fill={ICE} opacity="0.8" />
      </g>
    </g>
  );
}

function Deer({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="#FFFFFF">
      <path d="M8 30 C14 22 34 20 44 24 C50 18 54 14 58 10 L62 12 C60 18 56 24 52 28 C50 32 46 34 40 34 L46 44 L52 50 L48 52 L40 44 L34 36 C28 36 22 36 18 34 L10 42 L2 44 L1 41 L8 38 L12 33 Z" />
      <path d="M58 10 C58 4 54 0 50 -2 M57 6 C61 2 62 -2 61 -6 M52 1 L47 1 M60 -1 L64 -2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx="64" cy="13" r="2.4" />
    </g>
  );
}

function SleighSilhouette() {
  return (
    <g fill="#FFFFFF">
      <path d="M0 60 C0 46 8 40 18 40 H56 C64 40 70 34 76 30 L80 34 C76 46 68 60 52 62 H10 Z" />
      <path d="M-4 72 H66 C78 72 86 66 86 58 C86 52 80 50 77 54" stroke="#FFFFFF" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M14 62 L10 72 M52 62 L56 72" stroke="#FFFFFF" strokeWidth="3" />
      <path d="M2 42 C0 26 14 20 22 26 C26 30 24 38 22 42 Z" />
      <rect x="6" y="16" width="12" height="11" rx="1.5" />
      <path d="M28 42 C26 30 32 24 40 24 C48 24 52 32 50 42 Z" />
      <circle cx="40" cy="18" r="6.5" />
      <path d="M34 15 C34 6 42 0 48 2 L54 10 L50 12 C48 8 46 7 44 7 Z" />
      <circle cx="55" cy="11" r="2.4" />
      <path d="M50 30 C90 30 120 34 150 26 M150 26 C175 22 195 14 220 6" stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
      <Deer x={140} y={-4} />
      <Deer x={215} y={-36} />
    </g>
  );
}

export function ChristmasHeroBackdrop() {
  return (
    <div aria-hidden="true" className="xmas-hero absolute inset-0 -z-10">
      {/* Village and hills sit on the bottom edge; the sky gradient fills the rest. */}
      <svg className="xmas-hero-land" viewBox="0 0 1440 520" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="xh-snow-back" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#EAF4FB" />
            <stop offset="1" stopColor="#D2E6F5" />
          </linearGradient>
          <linearGradient id="xh-snow-front" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#E3F0FA" />
          </linearGradient>
        </defs>

        <g className="xh-rise" style={{ animationDelay: "0.1s" }}>
          {/* Back mountains green, front ones red: a red/green mix (owner request). */}
          <Peak x={130} top={210} width={320} light={GREEN_LIGHT} dark={GREEN_DARK} />
          <Peak x={1320} top={200} width={340} light={GREEN_LIGHT} dark={GREEN_DARK} />
        </g>
        <g className="xh-rise" style={{ animationDelay: "0.25s" }}>
          <Peak x={360} top={300} width={220} />
          <Peak x={470} top={360} width={160} />
          <Peak x={1090} top={310} width={230} />
        </g>
        <g className="xh-rise" style={{ animationDelay: "0.4s" }}>
          {/* Trees are green (owner request); the rest of the backdrop stays red, white and gold. */}
          <Pine cx={720} top={190} height={330} half={180} light="#2F8F4E" dark="#1E6B38" />
          <path
            className="xh-star"
            d="M720 160 L727 178 L746 179 L731 191 L736 210 L720 199 L704 210 L709 191 L694 179 L713 178 Z"
            fill={GOLD}
          />
        </g>
        <g className="xh-rise" style={{ animationDelay: "0.55s" }}>
          <House x={180} base={440} width={130} height={150} body="#FFFFFF" roof={GOLD} />
          <House x={445} base={470} width={80} height={78} body={GOLD} roof="#FFFFFF" chimney={false} />
          <House x={1010} base={400} width={120} height={140} body={GOLD} roof="#FFFFFF" />
          <House x={950} base={460} width={110} height={100} body="#FFFFFF" roof={GOLD_DARK} chimney={false} />
        </g>
        <g className="xh-rise" style={{ animationDelay: "0.7s" }}>
          <Pine cx={360} top={320} height={180} half={72} light="#4FAE72" dark="#2E8B57" />
          <Pine cx={1180} top={290} height={200} half={80} light="#4FAE72" dark="#2E8B57" />
        </g>
        <path d="M0 420 C260 380 520 390 760 450 C980 400 1220 390 1440 420 V520 H0 Z" fill="url(#xh-snow-back)" />
        <path d="M0 470 C300 430 620 445 860 495 C1080 460 1280 450 1440 470 V520 H0 Z" fill="url(#xh-snow-front)" />
      </svg>

      {/* Sky layer: clouds and Santa, anchored to the top. */}
      <svg className="xmas-hero-sky" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMin slice">
        <Cloud x={170} y={120} className="xh-cloud" />
        <Cloud x={1190} y={235} scale={0.9} className="xh-cloud xh-cloud-2" />
        <Cloud x={820} y={95} scale={0.6} className="xh-cloud xh-cloud-3" />
        <g transform="translate(1110 88) scale(0.62)">
          <g className="xh-sleigh">
            <SleighSilhouette />
          </g>
        </g>
      </svg>

      <Bells className="xmas-hero-bells xmas-bells-left" />
      <Bells className="xmas-hero-bells xmas-bells-right" />
    </div>
  );
}
