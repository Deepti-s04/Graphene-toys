import "server-only";

import { getEnv } from "@/lib/env";
import { matchIndianState } from "@/modules/checkout/constants";
import type { AddressAutofill, AddressSuggestion } from "@/modules/addresses/types";

/**
 * Google Maps Platform adapter (RFC §5.6): Places API (New) for address autocomplete
 * and place details, Geocoding API for "use my location" and PIN-code lookups.
 *
 * Called only from the server, so the key never ships to the browser and every call is
 * behind sign-in and a per-user rate limit (calls are billed). Autocomplete and details
 * share a session token so Google bills them as one session.
 */

const TIMEOUT_MS = 4000;

export function isMapsConfigured(): boolean {
  return Boolean(getEnv().GOOGLE_MAPS_API_KEY);
}

function apiKey(): string {
  const key = getEnv().GOOGLE_MAPS_API_KEY;
  if (!key) throw new Error("GOOGLE_MAPS_API_KEY is not set");
  return key;
}

async function googleFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    // Google's error body can echo request details; log status only.
    throw new Error(`Google Maps request failed with HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

type Component = { long: string; short: string; types: string[] };

/** Turns Google address components into the checkout form's fields. */
function toAutofill(components: Component[], location?: { lat: number; lng: number }, name?: string): AddressAutofill {
  const find = (...types: string[]) => {
    for (const type of types) {
      const hit = components.find((component) => component.types.includes(type));
      if (hit) return hit.long;
    }
    return undefined;
  };
  const join = (...parts: (string | undefined)[]) => {
    const unique = parts.filter((part): part is string => Boolean(part)).filter((part, i, all) => all.indexOf(part) === i);
    return unique.length ? unique.join(", ") : undefined;
  };

  const city = find("locality", "postal_town", "administrative_area_level_3", "administrative_area_level_2");
  let line1 = join(find("subpremise"), find("premise"), find("street_number"));
  // An establishment's name ("Phoenix Marketcity") is the best "building" we have.
  if (!line1 && name && name !== city) line1 = name;

  return {
    line1,
    line2: join(find("route"), find("sublocality_level_3"), find("sublocality_level_2"), find("sublocality_level_1", "neighborhood")),
    landmark: find("landmark", "point_of_interest"),
    city,
    state: matchIndianState(find("administrative_area_level_1")),
    pincode: find("postal_code"),
    latitude: location?.lat,
    longitude: location?.lng,
  };
}

/** Address suggestions in India for what the shopper has typed. */
export async function autocompleteAddress(input: string, sessionToken: string): Promise<AddressSuggestion[]> {
  type Response = {
    suggestions?: {
      placePrediction?: {
        placeId: string;
        text?: { text: string };
        structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } };
      };
    }[];
  };
  const data = await googleFetch<Response>("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey() },
    body: JSON.stringify({ input, sessionToken, includedRegionCodes: ["in"], languageCode: "en" }),
  });
  return (data.suggestions ?? []).flatMap(({ placePrediction: p }) =>
    p
      ? [
          {
            placeId: p.placeId,
            mainText: p.structuredFormat?.mainText?.text ?? p.text?.text ?? "",
            secondaryText: p.structuredFormat?.secondaryText?.text ?? "",
          },
        ]
      : [],
  );
}

/** Address fields for a chosen suggestion. Ends the billing session. */
export async function placeToAddress(placeId: string, sessionToken: string): Promise<AddressAutofill> {
  type Response = {
    displayName?: { text: string };
    addressComponents?: { longText: string; shortText: string; types: string[] }[];
    location?: { latitude: number; longitude: number };
  };
  const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en&sessionToken=${encodeURIComponent(sessionToken)}`;
  const data = await googleFetch<Response>(url, {
    headers: { "X-Goog-Api-Key": apiKey(), "X-Goog-FieldMask": "displayName,addressComponents,location" },
  });
  return toAutofill(
    (data.addressComponents ?? []).map((c) => ({ long: c.longText, short: c.shortText, types: c.types })),
    data.location ? { lat: data.location.latitude, lng: data.location.longitude } : undefined,
    data.displayName?.text,
  );
}

type GeocodeResponse = {
  status: string;
  results?: {
    address_components: { long_name: string; short_name: string; types: string[] }[];
    geometry: { location: { lat: number; lng: number } };
  }[];
};

function firstGeocode(data: GeocodeResponse, withLocation: boolean): AddressAutofill | null {
  if (data.status !== "OK" || !data.results?.length) return null;
  const [result] = data.results;
  return toAutofill(
    result.address_components.map((c) => ({ long: c.long_name, short: c.short_name, types: c.types })),
    withLocation ? result.geometry.location : undefined,
  );
}

/** Address fields for a point on the map ("use my current location"). */
export async function reverseGeocode(latitude: number, longitude: number): Promise<AddressAutofill | null> {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&region=in&language=en&key=${encodeURIComponent(apiKey())}`;
  return firstGeocode(await googleFetch<GeocodeResponse>(url), true);
}

/** City and state for an Indian PIN code. */
export async function lookupPincode(pincode: string): Promise<Pick<AddressAutofill, "city" | "state"> | null> {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?components=postal_code:${pincode}|country:IN&language=en&key=${encodeURIComponent(apiKey())}`;
  const found = firstGeocode(await googleFetch<GeocodeResponse>(url), false);
  return found ? { city: found.city, state: found.state } : null;
}
