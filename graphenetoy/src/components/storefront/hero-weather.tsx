"use client";

import { useEffect, useState } from "react";

import { sceneFor, timeOfDayFor, type TimeOfDay } from "@/modules/weather/theme";

import { WeatherBackdrop } from "./weather-backdrop";
import { useWeatherMood } from "./weather-mood";

// Landing hero background dressed for the shopper's local weather, season and time of day
// (weather-backdrop.tsx). Weather comes from Vercel's coarse IP location; without one, the
// season (ADR-025/026). Before it loads (and on the server) nothing renders.

/**
 * Time of day from the shopper's own clock, re-checked every 5 minutes. Read in an effect
 * (null until then), so the clock is never read during prerendering.
 */
function useTimeOfDay(): TimeOfDay | null {
  const [time, setTime] = useState<TimeOfDay | null>(null);
  useEffect(() => {
    const update = () => setTime(timeOfDayFor(new Date()));
    update();
    const id = setInterval(update, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

export function HeroWeatherBackdrop() {
  const mood = useWeatherMood();
  const time = useTimeOfDay();
  const night = time === "night";
  // Dark night sky: tell the page so the hero text and the clear navbar switch to light ink
  // (`sky-ink` / `sky-ink-muted` in globals.css).
  useEffect(() => {
    const root = document.documentElement;
    if (night) root.dataset.sky = "night";
    else delete root.dataset.sky;
    return () => {
      delete root.dataset.sky;
    };
  }, [night]);
  if (!mood || !time) return null;
  const scene = sceneFor(mood, time);
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-20">
      <WeatherBackdrop key={JSON.stringify(scene)} scene={scene} />
    </div>
  );
}
