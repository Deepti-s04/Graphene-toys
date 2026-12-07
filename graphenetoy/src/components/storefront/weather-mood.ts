"use client";

import { useEffect, useSyncExternalStore } from "react";

import { getWeatherMood } from "@/app/(store)/weather-actions";
import { seasonMood, type WeatherMood } from "@/modules/weather/theme";

// Weather mood for the landing hero's background (hero-weather.tsx).
// Looked up once per tab session (kept 15 min in sessionStorage). Starts with the season
// so the scene never waits; live weather swaps in when it arrives.

const STORAGE_KEY = "graphene:weather:v2";
const MAX_AGE_MS = 15 * 60 * 1000;

let current: WeatherMood | null = null;
let loading = false;
const listeners = new Set<() => void>();

function set(mood: WeatherMood) {
  current = mood;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ at: Date.now(), mood }));
  } catch {
    // Storage blocked: keep it in memory for this page.
  }
  for (const listener of listeners) listener();
}

function readStored(): WeatherMood | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const { at, mood } = JSON.parse(raw) as { at: number; mood: WeatherMood };
    if (Date.now() - at > MAX_AGE_MS || !mood?.condition) return null;
    return mood;
  } catch {
    return null;
  }
}

function ensureLoaded() {
  if (current || loading) return;
  const stored = readStored();
  if (stored) {
    current = stored;
    for (const listener of listeners) listener();
    return;
  }
  // Season first, so the scene has a mood straight away.
  current = seasonMood(new Date());
  for (const listener of listeners) listener();
  loading = true;
  getWeatherMood()
    .then(set)
    .catch(() => {})
    .finally(() => {
      loading = false;
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Null on the server and until the first effect runs. */
export function useWeatherMood(): WeatherMood | null {
  const mood = useSyncExternalStore(subscribe, () => current, () => null);
  useEffect(ensureLoaded, []);
  return mood;
}
