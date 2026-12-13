import { Bells } from "./christmas-decor";

// Christmas backdrop behind the landing hero and the transparent navbar (ADR-031), in the style
// of the owner's reference (bedimcode "responsive-christmas-website-4"): deep red sky, clouds,
// red paper-cut mountains, a big layered red tree with a gold star, white and gold houses, icy
// pines, snowy hills, and Santa in a red sleigh with a few presents and two leaping reindeer that glides in and then floats.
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

/** A reindeer leaping right: warm brown coat, dark antlers, red collar with a gold bell. */
function Reindeer({ x, y, nose }: { x: number; y: number; nose: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M8 30 C14 22 34 20 44 24 C50 18 54 14 58 10 L62 12 C60 18 56 24 52 28 C50 32 46 34 40 34 L46 44 L52 50 L48 52 L40 44 L34 36 C28 36 22 36 18 34 L10 42 L2 44 L1 41 L8 38 L12 33 Z"
        fill="#A0662F"
      />
      <ellipse cx="27" cy="31" rx="10" ry="2.6" fill="#E0BE93" opacity="0.85" />
      <path d="M8 30 C6 27 4 27 2 29" stroke="#FFF3E0" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path
        d="M58 10 C58 4 54 0 50 -2 M57 6 C61 2 62 -2 61 -6 M52 1 L47 1 M60 -1 L64 -2"
        stroke="#5A3A1A"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="58.5" cy="10.5" r="1" fill="#2B2F36" />
      <path d="M45 21 L53 30" stroke="#D7191C" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="50" cy="28.5" r="1.9" fill="#F2C46B" stroke="#B7791F" strokeWidth="0.6" />
      <circle cx="64" cy="13" r="2.6" fill={nose} />
    </g>
  );
}

/** A wrapped present with a cross ribbon and a bow on top. */
function Present({ x, y, w, h, box, ribbon, tilt = 0 }: { x: number; y: number; w: number; h: number; box: string; ribbon: string; tilt?: number }) {
  const cx = x + w / 2;
  return (
    <g transform={`rotate(${tilt} ${cx} ${y + h})`}>
      <rect x={x} y={y} width={w} height={h} rx="1.5" fill={box} />
      <rect x={x} y={y} width={w} height={h * 0.22} fill="#FFFFFF" opacity="0.18" />
      <rect x={cx - 1.4} y={y} width="2.8" height={h} fill={ribbon} />
      <rect x={x} y={y + h * 0.42} width={w} height="2.6" fill={ribbon} />
      <path d={`M${cx} ${y} C${cx - 6} ${y - 6} ${cx - 7} ${y + 1} ${cx} ${y} C${cx + 7} ${y + 1} ${cx + 6} ${y - 6} ${cx} ${y} Z`} fill={ribbon} />
    </g>
  );
}

/** Santa in his red sleigh with a few presents, pulled by two reindeer (Rudolph leads). */
function SantaSleigh() {
  return (
    <g>
      <defs>
        <linearGradient id="xh-sleigh-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F0342B" />
          <stop offset="1" stopColor="#A80B0B" />
        </linearGradient>
        <linearGradient id="xh-santa-coat" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F0342B" />
          <stop offset="1" stopColor="#C20500" />
        </linearGradient>
      </defs>

      {/* Reins from Santa's mitten to the reindeer. */}
      <path d="M76 31 C100 35 125 33 150 26 M150 26 C175 22 195 14 220 6" stroke="#F2C46B" strokeWidth="1.5" fill="none" />
      <Reindeer x={140} y={-4} nose="#5A3A1A" />
      <Reindeer x={215} y={-36} nose="#FF3B30" />
      <circle cx="279" cy="-23" r="5" fill="#FF3B30" opacity="0.3" />

      {/* A few presents piled behind Santa. */}
      <Present x={3} y={22} w={19} h={22} box="#2E8B57" ribbon="#E8140F" />
      <Present x={19} y={29} w={14} h={15} box="#3B82F6" ribbon="#F2C46B" tilt={-8} />
      <Present x={7} y={9} w={12} h={12} box="#F2C46B" ribbon="#EC4899" tilt={10} />

      {/* Santa. */}
      <path d="M34 44 C32 30 38 21 48 21 C58 21 64 30 62 44 Z" fill="url(#xh-santa-coat)" />
      <rect x="46.5" y="23" width="3.2" height="12" rx="1.6" fill="#FFFFFF" />
      <rect x="35" y="34" width="26" height="4" rx="1" fill="#1F1F1F" />
      <rect x="45" y="33.2" width="6.4" height="5.6" rx="1" fill="none" stroke="#F2C46B" strokeWidth="1.4" />
      <path d="M56 27 C64 27 70 29 74 31" stroke="#D7191C" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M68 27.6 L69 33.6" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="76" cy="31.5" r="3.2" fill="#1E6B38" />
      <circle cx="50" cy="15" r="6.6" fill="#F6C9A6" />
      <circle cx="54.6" cy="16.4" r="1.7" fill="#F28B82" opacity="0.8" />
      <circle cx="53.4" cy="13.2" r="0.95" fill="#2B2F36" />
      <path d="M43 15 C42 24 46 29.5 51 29.5 C56 29.5 59 24 57.5 17 C55.5 20 52.5 21 50 21 C47 21 45 19 43 15 Z" fill="#FFFFFF" />
      <path d="M49 18.6 C51 17.4 53.5 17.4 55.6 18.8 C53.5 20 51 20 49 18.6 Z" fill="#F1F1F1" stroke="#E2E2E2" strokeWidth="0.4" />
      <path d="M43 12 C44 3 52 -2 58 1 C62 3 65 7 66.5 12.5 L62.5 12.5 C61 9 58 7.5 55 7.5 C52 7.5 50 9.5 49 12 Z" fill="#D7191C" />
      <rect x="41.5" y="10" width="16.5" height="4.4" rx="2.2" fill="#FFFFFF" />
      <circle cx="66.5" cy="13.5" r="3" fill="#FFFFFF" />

      {/* Sleigh: red body with a gold trim, swirl and runner. */}
      <path
        d="M4 44 H70 C80 44 86 36 90 28 C93 22 100 21 101 27 C102 33 96 36 93 33 C89 50 78 62 60 62 H16 C8 62 4 56 4 48 Z"
        fill="url(#xh-sleigh-body)"
      />
      <path d="M5 46 H70 C80 46 86 38 90.5 30" stroke="#F2C46B" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M22 54 C25 48 33 48 35 53 C37 58 29 60 28 55" stroke="#F2C46B" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M44 54 C47 48 55 48 57 53 C59 58 51 60 50 55" stroke="#F2C46B" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M16 62 L12 74 M58 62 L62 74" stroke="#C9953E" strokeWidth="3" strokeLinecap="round" />
      <path d="M-3 74 H74 C86 74 95 68 95 60 C95 54 89 52 85 56" stroke="#E3B35B" strokeWidth="3.4" fill="none" strokeLinecap="round" />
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
        <g transform="translate(955 135) scale(0.72)">
          <g className="xh-sleigh">
            <SantaSleigh />
          </g>
        </g>
      </svg>

      <Bells className="xmas-hero-bells xmas-bells-left" />
      <Bells className="xmas-hero-bells xmas-bells-right" />
    </div>
  );
}
