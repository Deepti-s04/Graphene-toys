import type { IndianState } from "@/modules/checkout/constants";

import type { ADDRESS_LABELS } from "./schemas";

/** A saved delivery address, as the owner sees it. */
export type AddressDto = {
  id: string;
  fullName: string;
  phone: string;
  pincode: string;
  line1: string;
  line2: string;
  landmark: string | null;
  city: string;
  state: IndianState | string;
  label: (typeof ADDRESS_LABELS)[number] | string;
  isDefault: boolean;
  deliveryInstructions: string | null;
  latitude: number | null;
  longitude: number | null;
};

/** Fields Google Maps could fill in; the shopper checks and completes the rest. */
export type AddressAutofill = {
  line1?: string;
  line2?: string;
  landmark?: string;
  city?: string;
  state?: IndianState;
  pincode?: string;
  latitude?: number;
  longitude?: number;
};

export type AddressSuggestion = { placeId: string; mainText: string; secondaryText: string };
