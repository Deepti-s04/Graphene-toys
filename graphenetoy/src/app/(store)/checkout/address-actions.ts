"use server";

import { z } from "zod";

import { addressInputSchema, pincodeSchema } from "@/modules/addresses/schemas";
import { createAddress, updateAddress } from "@/modules/addresses/service";
import type { AddressAutofill, AddressDto, AddressSuggestion } from "@/modules/addresses/types";
import { runAction, type ActionResult } from "@/server/api/action";
import { AppError } from "@/server/api/errors";
import { requireApiUser } from "@/server/api/session";
import { parseOrThrow } from "@/server/api/validate";
import {
  autocompleteAddress,
  isMapsConfigured,
  lookupPincode,
  placeToAddress,
  reverseGeocode,
} from "@/server/providers/google-maps";
import { enforceRateLimit } from "@/server/rate-limit";

// Saving delivery addresses to the shopper's profile, and Google Maps lookups that fill
// the form. All behind sign-in; maps calls are billed, so they're rate limited per user.

const idSchema = z.string().min(1).max(64);
const sessionTokenSchema = z.string().regex(/^[A-Za-z0-9-]{16,64}$/);

export async function saveAddressAction(
  addressId: string | null,
  input: unknown,
): Promise<ActionResult<AddressDto>> {
  return runAction("saveAddress", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("account.address", session.user.id);
    const data = parseOrThrow(addressInputSchema, input);
    return addressId
      ? updateAddress(session.user.id, parseOrThrow(idSchema, addressId), data)
      : createAddress(session.user.id, data);
  });
}

async function mapsCall<T>(label: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  return runAction(label, async () => {
    const session = await requireApiUser();
    if (!isMapsConfigured()) throw new AppError("SERVICE_UNAVAILABLE", "Address search isn't available right now.");
    await enforceRateLimit("maps.lookup", session.user.id, "Too many address lookups. Type the address in for now.");
    try {
      return await fn();
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error(`[maps] ${label} failed`, error);
      throw new AppError("SERVICE_UNAVAILABLE", "Address search didn't answer. Type the address in for now.");
    }
  });
}

export async function searchAddressAction(query: unknown, sessionToken: unknown): Promise<ActionResult<AddressSuggestion[]>> {
  return mapsCall("searchAddress", () =>
    autocompleteAddress(
      parseOrThrow(z.string().trim().min(3).max(120), query),
      parseOrThrow(sessionTokenSchema, sessionToken),
    ),
  );
}

export async function addressFromPlaceAction(placeId: unknown, sessionToken: unknown): Promise<ActionResult<AddressAutofill>> {
  return mapsCall("addressFromPlace", () =>
    placeToAddress(
      parseOrThrow(z.string().min(1).max(300).regex(/^[A-Za-z0-9_-]+$/), placeId),
      parseOrThrow(sessionTokenSchema, sessionToken),
    ),
  );
}

export async function addressFromLocationAction(latitude: unknown, longitude: unknown): Promise<ActionResult<AddressAutofill | null>> {
  return mapsCall("addressFromLocation", () =>
    reverseGeocode(
      parseOrThrow(z.number().min(6).max(38), latitude), // India's bounding box
      parseOrThrow(z.number().min(68).max(98), longitude),
    ),
  );
}

export async function cityFromPincodeAction(pincode: unknown): Promise<ActionResult<AddressAutofill | null>> {
  return mapsCall("cityFromPincode", () => lookupPincode(parseOrThrow(pincodeSchema, pincode)));
}
