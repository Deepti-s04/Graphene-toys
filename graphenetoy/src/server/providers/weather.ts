import "server-only";
import { cacheLife } from "next/cache";

/**
 * Current weather from Open-Meteo (https://open-meteo.com, free, no API key). Only the
 * server calls it, with coordinates rounded to 0.1° (about 11 km), so the provider never
 * sees the shopper's IP or exact position. Results are cached per rounded location.
 */

export type CurrentWeather = { temperatureC: number; code: number };

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";

/** Rounds to 0.1°: enough for weather, too coarse to locate anyone. */
export const roundCoord = (value: number) => Math.round(value * 10) / 10;

/** Null when the provider is unreachable or answers with something unexpected. */
export async function getCurrentWeather(latitude: number, longitude: number): Promise<CurrentWeather | null> {
  return fetchCurrentWeather(roundCoord(latitude), roundCoord(longitude));
}

async function fetchCurrentWeather(latitude: number, longitude: number): Promise<CurrentWeather | null> {
  "use cache";
  // Weather changes slowly; one lookup per area every 15 minutes is plenty.
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });

  const url = new URL(ENDPOINT);
  url.searchParams.set("latitude", String(latitude));
  url.searchParams.set("longitude", String(longitude));
  url.searchParams.set("current", "temperature_2m,weather_code");

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const body = (await response.json()) as { current?: { temperature_2m?: unknown; weather_code?: unknown } };
    const temperature = body.current?.temperature_2m;
    const code = body.current?.weather_code;
    if (typeof temperature !== "number" || typeof code !== "number") return null;
    return { temperatureC: temperature, code };
  } catch {
    return null;
  }
}
