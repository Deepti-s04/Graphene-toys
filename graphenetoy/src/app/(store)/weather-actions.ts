"use server";

import { headers } from "next/headers";
import { z } from "zod";

import { conditionFromCode, seasonFor, seasonMood as seasonMoodFor, type WeatherMood } from "@/modules/weather/theme";
import { getCurrentWeather } from "@/server/providers/weather";
import { AppError } from "@/server/api/errors";
import { clientIpFromHeaders, enforceRateLimit } from "@/server/rate-limit";

// Public endpoint (rule 7): validate, rate limit, read. Nothing is stored.
// Location comes from the browser only when the shopper taps "Match my weather"; otherwise
// from Vercel's coarse IP geolocation headers. Neither is logged or kept. With no location
// (e.g. local development) the mood follows the Indian season instead.

const coordsSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .optional();

const seasonMood = (): WeatherMood => seasonMoodFor(new Date());

function ipLocation(h: Headers): { latitude: number; longitude: number; place: string | null } | null {
  const latitude = Number(h.get("x-vercel-ip-latitude"));
  const longitude = Number(h.get("x-vercel-ip-longitude"));
  if (!h.get("x-vercel-ip-latitude") || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  let place: string | null = null;
  try {
    const city = h.get("x-vercel-ip-city");
    place = city ? decodeURIComponent(city).slice(0, 60) : null;
  } catch {
    place = null;
  }
  return { latitude, longitude, place };
}

export async function getWeatherMood(coords?: unknown): Promise<WeatherMood> {
  const parsed = coordsSchema.safeParse(coords);
  if (!parsed.success) return seasonMood();

  const h = await headers();
  try {
    await enforceRateLimit("weather.lookup", clientIpFromHeaders(h));
  } catch (error) {
    if (error instanceof AppError && error.code === "RATE_LIMITED") return seasonMood();
    throw error;
  }

  const location = parsed.data ? { ...parsed.data, place: null } : ipLocation(h);
  if (!location) return seasonMood();

  const weather = await getCurrentWeather(location.latitude, location.longitude);
  if (!weather) return seasonMood();

  return {
    condition: conditionFromCode(weather.code),
    temperatureC: Math.round(weather.temperatureC),
    place: location.place,
    season: seasonFor(new Date()),
    source: "weather",
  };
}
