"use client";

import { useEffect, useState } from "react";

import { sceneFor, timeOfDayFor, type TimeOfDay } from "@/modules/weather/theme";

import { WeatherBackdrop } from "./weather-backdrop";
import { useWeatherMood } from "./weather-mood";

// Landing hero background dressed for the shopper's local weather, season and time of day
// (weather-backdrop.tsx). Weather comes from Vercel's coarse IP location; without one, the
// season (ADR-025/026). Before it loads (and on the server) nothing renders.

/** Time of day from the shopper's own clock, re-checked every 5 minutes. */
function useTimeOfDay(): TimeOfDay {
  const [time, setTime] = useState<TimeOfDay>(() => timeOfDayFor(new Date()));
  useEffect(() => {
    const id = setInterval(() => setTime(timeOfDayFor(new Date())), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

export function HeroWeatherBackdrop() {
  const mood = useWeatherMood();
  const time = useTimeOfDay();
  if (!mood) return null;
  const scene = sceneFor(mood, time);
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-20">
      <WeatherBackdrop key={JSON.stringify(scene)} scene={scene} />
    </div>
  );
}
