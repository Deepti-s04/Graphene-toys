"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import type { Scene } from "@/modules/weather/theme";

// Animated weather behind the landing hero (hero-weather.tsx), built from layers so every
// mix works: winter + sunny = sun with a few flakes and frost; summer night = moon, stars and
// fireflies; monsoon dusk = low sun behind grey clouds with rain; and so on.
//   Sky tint     time of day × condition (dawn peach, day blue / grey, dusk orange-violet,
//                night indigo, kept light enough for the dark headline text)
//   Light        sun (day), low sun on the horizon (dawn east, dusk west), moon + stars (night)
//   Clouds       few and white (partly), many and grey (overcast/rain/fog), dark (storm)
//   Weather      drizzle, rain + ripples, storm + lightning, snow, mist bands
//   Temperature  cold: frost corners + falling snowflakes (day or night); hot: heat haze
//                + rising warm specks
//   Night        moon, twinkling stars and the odd shooting star
//   Season       spring petals, autumn leaves, summer-night fireflies
// Decorative only (aria-hidden, no pointer events). Reduced motion: still layers only.

const random = (min: number, max: number) => min + Math.random() * (max - min);

type Particle = { left: number; top: number; size: number; duration: number; delay: number; drift: number; opacity: number };

function particles(count: number, size: [number, number], duration: [number, number], drift: [number, number] = [0, 0]) {
  return Array.from({ length: count }, (): Particle => ({
    left: random(-5, 105),
    top: random(2, 70),
    size: random(...size),
    duration: random(...duration),
    delay: -random(0, duration[1]),
    drift: random(...drift),
    opacity: random(0.45, 1),
  }));
}

const anim = (name: string, p: Particle, timing = "linear") =>
  ({
    animation: `${name} ${p.duration}s ${timing} ${p.delay}s infinite`,
    "--drift": `${p.drift}px`,
  }) as React.CSSProperties;

const WET = new Set(["drizzle", "rain", "storm"]);
const GREY = new Set(["overcast", "fog", "drizzle", "rain", "storm"]);

export function WeatherBackdrop({ scene }: { scene: Scene }) {
  // Rendered only in the browser (after the mood loads), so random is safe. Keyed by the
  // scene, so a new scene gets fresh particles.
  const [layers] = useState(() => ({
    rain: particles(scene.condition === "storm" ? 95 : scene.condition === "rain" ? 70 : 32, [14, 28], [0.5, 0.95]),
    ripples: particles(10, [18, 40], [1.4, 2.2]),
    snow: particles(scene.condition === "snow" ? 60 : 34, [3, 8], [8, 15], [-28, 28]),
    crystals: particles(scene.condition === "snow" ? 22 : 16, [11, 20], [10, 18], [-40, 40]),
    shootingStars: Array.from({ length: 4 }, (_, i) => ({
      left: random(35, 95),
      top: random(3, 30),
      duration: random(7, 12),
      delay: -random(0, 12) - i * 2.5,
    })),
    stars: particles(46, [1.5, 3.5], [2, 5]).map((s) => ({ ...s, top: random(2, 55) })),
    heat: particles(16, [3, 6], [4, 8], [-30, 30]),
    fireflies: particles(14, [3, 5], [5, 9], [-40, 40]).map((f) => ({ ...f, top: random(35, 90) })),
    petals: particles(12, [7, 11], [10, 16], [20, 90]),
    leaves: particles(12, [9, 14], [9, 15], [30, 110]),
    mist: Array.from({ length: 3 }, (_, i) => ({ top: 18 + i * 24, duration: random(40, 70), delay: -random(0, 60) })),
    clouds: Array.from({ length: 5 }, (_, i) => ({
      top: random(3, 30),
      scale: random(0.7, 1.35),
      duration: random(60, 100),
      delay: -random(0, 100) - i * 12,
    })),
  }));

  const { condition, time, cold, hot, season } = scene;
  const night = time === "night";
  const wet = WET.has(condition);
  const grey = GREY.has(condition);
  const clearish = condition === "clear" || condition === "partly";
  const cloudCount = { clear: 0, partly: 2, overcast: 4, fog: 3, drizzle: 4, rain: 4, storm: 5, snow: 3 }[condition];

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Sky tint. Day: a natural sky blue, deeper overhead and paler toward the horizon,
          dark enough at the top for white snowflakes to show. */}
      <div
        className={cn(
          "absolute inset-0",
          time === "dawn" && "bg-linear-to-b from-rose-200/60 via-amber-100/45 to-transparent",
          time === "dusk" && "bg-linear-to-b from-indigo-200/55 via-rose-200/45 to-orange-100/30",
          night &&
            (grey
              ? "bg-linear-to-b from-[rgb(8_9_14/0.98)] via-[rgb(22_24_34/0.88)] to-[rgb(68_71_86/0.42)]"
              : "bg-linear-to-b from-[rgb(3_4_11/0.99)] via-[rgb(9_12_30/0.92)] to-[rgb(34_40_76/0.48)]"),
          time === "day" && grey && "bg-linear-to-b from-slate-300/55 via-slate-200/30 to-transparent",
          time === "day" && !grey && hot && "bg-linear-to-bl from-amber-200/70 via-sky-200/45 to-transparent",
          time === "day" && !grey && !hot && cold && "bg-linear-to-b from-[rgb(122_178_226/0.82)] via-[rgb(172_210_240/0.58)] to-[rgb(222_237_249/0.22)]",
          time === "day" && !grey && !hot && !cold && "bg-linear-to-b from-[rgb(122_178_226/0.82)] via-[rgb(172_210_240/0.58)] to-[rgb(222_237_249/0.22)]",
        )}
      />
      {/* Horizon glow at sunrise / sunset. */}
      {(time === "dawn" || time === "dusk") && (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t to-transparent",
            time === "dawn" ? "from-amber-200/50" : "from-orange-300/45",
          )}
        />
      )}

      {/* Stars and moon. Stars hide behind thick cloud. */}
      {night && !grey &&
        layers.stars.map((star, i) => (
          <span
            key={`s${i}`}
            className="absolute rounded-full bg-white shadow-[0_0_6px_2px_rgb(255_255_255/0.7)]"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              animation: `twinkle ${star.duration}s ease-in-out ${star.delay}s infinite`,
            }}
          />
        ))}
      {night && condition !== "storm" && (
        <div
          className={cn("absolute top-[12%] right-[9%] size-28 motion-safe:animate-[moon-float_9s_ease-in-out_infinite]", grey && "opacity-55")}
        >
          {/* Soft halo, then a glowing crescent with a hint of the dark side and a few craters. */}
          <div className="absolute -inset-10 rounded-full bg-[radial-gradient(circle,rgb(255_244_214/0.35),rgb(255_244_214/0.08)_45%,transparent_70%)]" />
          <svg viewBox="0 0 100 100" className="relative size-full drop-shadow-[0_0_18px_rgb(255_240_200/0.7)]">
            <defs>
              <radialGradient id="moon-face" cx="35%" cy="35%" r="75%">
                <stop offset="0" stopColor="#fffdf3" />
                <stop offset="0.6" stopColor="#fbefc6" />
                <stop offset="1" stopColor="#e9d49a" />
              </radialGradient>
              <mask id="moon-crescent">
                <rect width="100" height="100" fill="white" />
                <circle cx="66" cy="38" r="40" fill="black" />
              </mask>
            </defs>
            {/* Earthshine: the unlit part, just visible. */}
            <circle cx="50" cy="50" r="44" fill="rgb(200 210 255 / 0.12)" />
            <g mask="url(#moon-crescent)">
              <circle cx="50" cy="50" r="44" fill="url(#moon-face)" />
              <circle cx="24" cy="58" r="5" fill="#e7d39b" opacity="0.7" />
              <circle cx="36" cy="78" r="3.5" fill="#e7d39b" opacity="0.6" />
              <circle cx="18" cy="40" r="2.5" fill="#e7d39b" opacity="0.55" />
            </g>
          </svg>
        </div>
      )}

      {/* Shooting stars streaking down-left now and then, on clear-ish nights. */}
      {night && !grey &&
        layers.shootingStars.map((star, i) => (
          <span
            key={`ss${i}`}
            className="absolute h-0.5 w-28 rounded-full bg-linear-to-r from-white via-white/70 to-transparent shadow-[0_0_6px_rgb(255_255_255/0.9)] motion-reduce:hidden"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              animation: `shooting-star ${star.duration}s ease-out ${star.delay}s infinite`,
            }}
          />
        ))}

      {/* Sun: overhead by day (pale when cold, huge when hot), low on the horizon at dawn/dusk. */}
      {time === "day" && !grey && condition !== "snow" && (
        <div className={cn("absolute", hot ? "-top-16 -right-16 size-72" : "top-2 right-[6%] size-40")}>
          <div
            className={cn("absolute inset-0 rounded-full motion-safe:animate-spin-slow", hot ? "opacity-55" : "opacity-40")}
            style={{
              background: "repeating-conic-gradient(from 0deg, rgb(251 191 36 / 0.55) 0deg 8deg, transparent 8deg 22deg)",
              maskImage: "radial-gradient(circle, black 30%, transparent 70%)",
            }}
          />
          <div
            className={cn(
              "absolute inset-[24%] rounded-full",
              "bg-radial from-yellow-100 via-amber-200 to-amber-300 shadow-[0_0_45px_14px_rgb(252_211_77/0.45)]",
            )}
            style={{ animation: "sun-pulse 3.2s ease-in-out infinite" }}
          />
        </div>
      )}
      {(time === "dawn" || time === "dusk") && condition !== "storm" && (
        <div
          className={cn(
            "absolute -bottom-20 size-56 rounded-full",
            time === "dawn" ? "left-[6%] bg-amber-300" : "right-[6%] bg-orange-400",
            grey ? "opacity-40" : "opacity-85",
            "shadow-[0_0_90px_40px_rgb(251_146_60/0.45)]",
          )}
          style={{ animation: "sun-pulse 4s ease-in-out infinite" }}
        />
      )}

      {/* Clouds. */}
      {layers.clouds.slice(0, cloudCount).map((cloud, i) => (
        <svg
          key={`c${i}`}
          viewBox="0 0 120 50"
          className={cn(
            "absolute left-0 w-44",
            condition === "storm"
              ? "text-slate-500/75"
              : grey
                ? night
                  ? "text-slate-500/60"
                  : "text-slate-300/85"
                : night
                  ? "text-indigo-200/25"
                  : "text-white/90",
          )}
          style={{
            top: `${cloud.top}%`,
            scale: String(cloud.scale),
            animation: `cloud-drift ${cloud.duration}s linear ${cloud.delay}s infinite`,
          }}
        >
          <path fill="currentColor" d="M20 45 a16 16 0 0 1 2-31 a22 22 0 0 1 40-6 a18 18 0 0 1 32 8 a15 15 0 0 1 6 29 z" />
        </svg>
      ))}

      {/* Lightning flashes in a storm. */}
      {condition === "storm" && (
        <div className="absolute inset-0 bg-white motion-reduce:hidden" style={{ animation: "lightning 7s linear infinite" }} />
      )}

      {/* Rain / drizzle, with ripples along the bottom. */}
      {wet && (
        <>
          {layers.rain.map((drop, i) => (
            <span
              key={`d${i}`}
              className={cn(
                "absolute -top-8 rounded-full bg-linear-to-b from-transparent motion-reduce:hidden",
                condition === "drizzle" ? "w-px to-sky-500" : "w-[1.5px] to-light-primary",
              )}
              style={{
                left: `${drop.left}%`,
                height: condition === "drizzle" ? drop.size * 0.6 : drop.size,
                opacity: drop.opacity * (condition === "drizzle" ? 0.35 : 0.5),
                ...anim("rain-fall", drop),
              }}
            />
          ))}
          {layers.ripples.slice(0, condition === "drizzle" ? 4 : 10).map((ripple, i) => (
            <span
              key={`r${i}`}
              className="absolute bottom-2 h-2 rounded-[50%] border border-light-primary/45 motion-reduce:hidden"
              style={{ left: `${ripple.left}%`, width: ripple.size, ...anim("rain-ripple", ripple, "ease-out") }}
            />
          ))}
        </>
      )}

      {/* Snow: a full fall when snowing; just a few flakes when it's merely cold and dry. */}
      {(condition === "snow" || (cold && !wet)) &&
        layers.snow.map((flake, i) => (
          <span
            key={`f${i}`}
            className="absolute -top-4 rounded-full bg-white shadow-[0_0_6px_1px_rgb(255_255_255/0.9),0_0_2px_rgb(14_116_144/0.45)] motion-reduce:hidden"
            style={{
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              opacity: 0.75 + flake.opacity * 0.25,
              ...anim("snow-fall", flake),
            }}
          />
        ))}
      {(condition === "snow" || (cold && !wet)) &&
        layers.crystals.map((flake, i) => (
          <span
            key={`x${i}`}
            className="absolute -top-6 leading-none text-white [text-shadow:0_0_8px_rgb(255_255_255/0.95),0_0_3px_rgb(14_116_144/0.6)] motion-reduce:hidden"
            style={{ left: `${flake.left}%`, fontSize: flake.size + 2, opacity: 0.8 + flake.opacity * 0.2, ...anim("snowflake-fall", flake) }}
          >
            {i % 3 === 0 ? "❅" : i % 3 === 1 ? "❄" : "❆"}
          </span>
        ))}
      {/* Frost in the corners when cold; a snow line along the bottom when snowing. */}
      {(cold || condition === "snow") && (
        <>
          <div className="absolute -top-12 -left-12 size-56 rounded-full bg-white/55 blur-2xl" />
          <div className="absolute -bottom-12 -left-10 size-44 rounded-full bg-sky-50/70 blur-2xl" />
          <div className="absolute -right-10 -bottom-12 size-44 rounded-full bg-sky-50/70 blur-2xl" />
        </>
      )}
      {condition === "snow" && <div className="absolute inset-x-0 -bottom-3 h-8 rounded-[50%] bg-white/90 blur-[2px]" />}

      {/* Mist bands drifting across: fog, or a cold dawn. */}
      {(condition === "fog" || (cold && time === "dawn")) &&
        layers.mist.map((band, i) => (
          <div
            key={`m${i}`}
            className="absolute -left-1/4 h-20 w-[150%] rounded-full bg-white/45 blur-2xl"
            style={{ top: `${band.top}%`, animation: `fog-drift ${band.duration}s ease-in-out ${band.delay}s infinite alternate` }}
          />
        ))}

      {/* Heat: haze along the bottom and warm specks rising. */}
      {hot && !wet && (
        <>
          <div
            className="absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-amber-200/60 to-transparent blur-md motion-reduce:hidden"
            style={{ animation: "heat-shimmer 2.4s ease-in-out infinite" }}
          />
          {layers.heat.map((speck, i) => (
            <span
              key={`h${i}`}
              className="absolute bottom-4 rounded-full bg-amber-400 motion-reduce:hidden"
              style={{ left: `${speck.left}%`, width: speck.size, height: speck.size, ...anim("heat-rise", speck, "ease-out") }}
            />
          ))}
        </>
      )}

      {/* Fireflies on warm, dry nights. */}
      {night && !cold && !wet && (season === "summer" || season === "monsoon" || season === "spring") &&
        layers.fireflies.map((fly, i) => (
          <span
            key={`ff${i}`}
            className="absolute rounded-full bg-lime-200 shadow-[0_0_8px_3px_rgb(217_249_157/0.8)] motion-reduce:hidden"
            style={{ left: `${fly.left}%`, top: `${fly.top}%`, width: fly.size, height: fly.size, ...anim("firefly", fly, "ease-in-out") }}
          />
        ))}

      {/* Season touches on fair days: spring petals, autumn leaves. */}
      {!night && clearish && season === "spring" &&
        layers.petals.map((petal, i) => (
          <span
            key={`p${i}`}
            className={cn("absolute -top-4 rounded-[60%_10%] motion-reduce:hidden", i % 2 ? "bg-rose-300/75" : "bg-pink-200/85")}
            style={{ left: `${petal.left}%`, width: petal.size, height: petal.size * 0.7, ...anim("petal-fall", petal) }}
          />
        ))}
      {!night && !wet && season === "autumn" &&
        layers.leaves.map((leaf, i) => (
          <span
            key={`l${i}`}
            className={cn(
              "absolute -top-4 rounded-[70%_0] motion-reduce:hidden",
              ["bg-orange-400/80", "bg-amber-500/75", "bg-red-400/70"][i % 3],
            )}
            style={{ left: `${leaf.left}%`, width: leaf.size, height: leaf.size * 0.65, ...anim("petal-fall", leaf) }}
          />
        ))}
    </div>
  );
}
