"use client";

import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, LocateFixed, MapPin, Search, X } from "lucide-react";

import {
  addressFromLocationAction,
  addressFromPlaceAction,
  cityFromPincodeAction,
  saveAddressAction,
  searchAddressAction,
} from "@/app/(store)/checkout/address-actions";
import { cn } from "@/lib/utils";
import { ADDRESS_LABELS } from "@/modules/addresses/schemas";
import type { AddressAutofill, AddressDto, AddressSuggestion } from "@/modules/addresses/types";
import { INDIAN_STATES } from "@/modules/checkout/constants";

// Add / edit delivery address, in a dialog. Same fields as Amazon India's form. With
// Google Maps configured, the search box and "Use my current location" fill the fields
// (the shopper then checks them); typing a PIN code fills city and state. Everything is
// validated again on the server (addressInputSchema).

type Values = {
  fullName: string;
  phone: string;
  pincode: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  label: (typeof ADDRESS_LABELS)[number];
  isDefault: boolean;
  deliveryInstructions: string;
  latitude?: number;
  longitude?: number;
};

const EMPTY: Values = {
  fullName: "",
  phone: "",
  pincode: "",
  line1: "",
  line2: "",
  landmark: "",
  city: "",
  state: "",
  label: "Home",
  isDefault: false,
  deliveryInstructions: "",
};

function fromAddress(address: AddressDto): Values {
  return {
    fullName: address.fullName,
    phone: address.phone,
    pincode: address.pincode,
    line1: address.line1,
    line2: address.line2,
    landmark: address.landmark ?? "",
    city: address.city,
    state: address.state,
    label: (ADDRESS_LABELS as readonly string[]).includes(address.label) ? (address.label as Values["label"]) : "Other",
    isDefault: address.isDefault,
    deliveryInstructions: address.deliveryInstructions ?? "",
    latitude: address.latitude ?? undefined,
    longitude: address.longitude ?? undefined,
  };
}

const newToken = () => crypto.randomUUID();

export function AddressDialog({
  address,
  defaultName,
  defaultPhone,
  mapsEnabled,
  onClose,
  onSaved,
}: {
  /** Edit this one; omit to add a new address. */
  address?: AddressDto;
  defaultName?: string;
  /** The account's OTP-verified mobile number, offered as a starting value for a new address. */
  defaultPhone?: string;
  mapsEnabled: boolean;
  onClose: () => void;
  onSaved: (address: AddressDto) => void;
}) {
  const titleId = useId();
  const [values, setValues] = useState<Values>(() =>
    address ? fromAddress(address) : { ...EMPTY, fullName: defaultName ?? "", phone: defaultPhone ?? "" },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [filledFromMap, setFilledFromMap] = useState(false);
  const [saving, startSaving] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);

  // Escape closes; the page behind doesn't scroll while the dialog is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function applyAutofill(fill: AddressAutofill) {
    setValues((current) => ({
      ...current,
      line1: fill.line1 ?? current.line1,
      line2: fill.line2 ?? current.line2,
      landmark: fill.landmark ?? current.landmark,
      city: fill.city ?? current.city,
      state: fill.state ?? current.state,
      pincode: fill.pincode ?? current.pincode,
      latitude: fill.latitude ?? current.latitude,
      longitude: fill.longitude ?? current.longitude,
    }));
    setErrors({});
    setFilledFromMap(true);
    // The house/flat number is rarely in map data: send the shopper there next.
    requestAnimationFrame(() => panelRef.current?.querySelector<HTMLInputElement>("#address-line1")?.focus());
  }

  // PIN code → city and state, like Amazon. Only fills empty fields, never overwrites.
  const lastPincode = useRef(values.pincode);
  async function onPincode(pincode: string) {
    set("pincode", pincode);
    if (!mapsEnabled || !/^[1-9]\d{5}$/.test(pincode) || pincode === lastPincode.current) return;
    lastPincode.current = pincode;
    const result = await cityFromPincodeAction(pincode);
    if (result.ok && result.data) {
      const { city, state } = result.data;
      setValues((current) => ({
        ...current,
        city: current.city || city || "",
        state: current.state || state || "",
      }));
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    startSaving(async () => {
      const result = await saveAddressAction(address?.id ?? null, {
        ...values,
        landmark: values.landmark || undefined,
        deliveryInstructions: values.deliveryInstructions || undefined,
      });
      if (result.ok) {
        onSaved(result.data);
        return;
      }
      const fieldErrors: Record<string, string> = {};
      for (const [key, messages] of Object.entries(result.fields ?? {})) fieldErrors[key] = messages[0];
      setErrors(fieldErrors);
      setFormError(result.fields ? "Check the highlighted fields." : result.message);
      const first = Object.keys(fieldErrors)[0];
      if (first) panelRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    });
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-gutter-lg">
      <div className="absolute inset-0 animate-in bg-on-surface/40 fade-in" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative flex max-h-[92dvh] w-full max-w-2xl animate-in flex-col overflow-hidden rounded-t-xl bg-surface-container-lowest shadow-2xl duration-200 slide-in-from-bottom-6 sm:rounded-xl sm:fade-in sm:slide-in-from-bottom-2"
      >
        <header className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant px-gutter-lg py-gutter-md">
          <h2 id={titleId} className="type-title-lg text-on-surface">
            {address ? "Edit address" : "Add a new address"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-9 items-center justify-center rounded-full text-on-surface-variant motion-state-change hover:bg-surface-container"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-col gap-gutter-md overflow-y-auto px-gutter-lg py-gutter-md">
            {mapsEnabled && <MapSearch onFill={applyAutofill} />}
            {filledFromMap && (
              <p className="flex animate-pop-in items-center gap-2 rounded-md bg-tertiary/10 px-gutter-sm py-2 type-label-sm text-tertiary">
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                Filled from Google Maps. Add your flat or house number and check the rest.
              </p>
            )}

            <Field label="Country/Region" htmlFor="address-country">
              <select id="address-country" disabled className={inputClass(false)} value="IN">
                <option value="IN">India</option>
              </select>
            </Field>

            <Field label="Full name (first and last name)" htmlFor="address-fullName" error={errors.fullName}>
              <input
                id="address-fullName"
                name="fullName"
                autoComplete="name"
                value={values.fullName}
                onChange={(e) => set("fullName", e.target.value)}
                className={inputClass(Boolean(errors.fullName))}
                required
              />
            </Field>

            <Field label="Mobile number" htmlFor="address-phone" error={errors.phone} hint="May be used to help with delivery">
              <div className="flex">
                <span className="flex items-center rounded-l-md border border-r-0 border-outline bg-surface-container-low px-3 type-body-md text-on-surface-variant">
                  +91
                </span>
                <input
                  id="address-phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={14}
                  value={values.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  className={cn(inputClass(Boolean(errors.phone)), "rounded-l-none")}
                  required
                />
              </div>
            </Field>

            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
              <Field label="PIN code" htmlFor="address-pincode" error={errors.pincode} hint="6 digits [0-9]">
                <input
                  id="address-pincode"
                  name="pincode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  value={values.pincode}
                  onChange={(e) => onPincode(e.target.value.replace(/\D/g, ""))}
                  className={inputClass(Boolean(errors.pincode))}
                  required
                />
              </Field>
              <Field label="Address type" htmlFor="address-label-Home">
                <div className="flex gap-2" role="radiogroup" aria-label="Address type">
                  {ADDRESS_LABELS.map((label) => (
                    <button
                      key={label}
                      id={`address-label-${label}`}
                      type="button"
                      role="radio"
                      aria-checked={values.label === label}
                      onClick={() => set("label", label)}
                      className={cn(
                        "h-11 flex-1 rounded-md border type-label-lg motion-state-change active:scale-95",
                        values.label === label
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-outline-variant text-on-surface hover:bg-surface-container-low",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <Field label="Flat, House no., Building, Company, Apartment" htmlFor="address-line1" error={errors.line1}>
              <input
                id="address-line1"
                name="line1"
                autoComplete="address-line1"
                value={values.line1}
                onChange={(e) => set("line1", e.target.value)}
                className={inputClass(Boolean(errors.line1))}
                required
              />
            </Field>

            <Field label="Area, Street, Sector, Village" htmlFor="address-line2" error={errors.line2}>
              <input
                id="address-line2"
                name="line2"
                autoComplete="address-line2"
                value={values.line2}
                onChange={(e) => set("line2", e.target.value)}
                className={inputClass(Boolean(errors.line2))}
                required
              />
            </Field>

            <Field label="Landmark" htmlFor="address-landmark" error={errors.landmark} optional>
              <input
                id="address-landmark"
                name="landmark"
                placeholder="E.g. near Apollo Hospital"
                value={values.landmark}
                onChange={(e) => set("landmark", e.target.value)}
                className={inputClass(Boolean(errors.landmark))}
              />
            </Field>

            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
              <Field label="Town/City" htmlFor="address-city" error={errors.city}>
                <input
                  id="address-city"
                  name="city"
                  autoComplete="address-level2"
                  value={values.city}
                  onChange={(e) => set("city", e.target.value)}
                  className={inputClass(Boolean(errors.city))}
                  required
                />
              </Field>
              <Field label="State" htmlFor="address-state" error={errors.state}>
                <select
                  id="address-state"
                  name="state"
                  autoComplete="address-level1"
                  value={values.state}
                  onChange={(e) => set("state", e.target.value)}
                  className={inputClass(Boolean(errors.state))}
                  required
                >
                  <option value="" disabled>
                    Choose a state
                  </option>
                  {INDIAN_STATES.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 type-body-md text-on-surface">
              <input
                type="checkbox"
                checked={values.isDefault}
                onChange={(e) => set("isDefault", e.target.checked)}
                className="size-4 accent-primary"
              />
              Make this my default address
            </label>

            <Field
              label="Delivery instructions"
              htmlFor="address-instructions"
              error={errors.deliveryInstructions}
              optional
              hint="Notes, preferences and more"
            >
              <textarea
                id="address-instructions"
                name="deliveryInstructions"
                rows={2}
                maxLength={240}
                placeholder="E.g. ring the bell twice, leave with the security guard"
                value={values.deliveryInstructions}
                onChange={(e) => set("deliveryInstructions", e.target.value)}
                className={cn(inputClass(Boolean(errors.deliveryInstructions)), "h-auto py-2")}
              />
            </Field>
          </div>

          <footer className="flex flex-col gap-2 border-t border-outline-variant px-gutter-lg py-gutter-md">
            {formError && (
              <p role="alert" className="type-label-sm text-error">
                {formError}
              </p>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary type-label-lg text-on-primary motion-state-change hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60"
            >
              {saving && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
              {address ? "Save changes" : "Use this address"}
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body,
  );
}

function inputClass(invalid: boolean) {
  return cn(
    "h-11 w-full rounded-md border bg-surface-container-lowest px-3 type-body-md text-on-surface outline-none motion-state-change placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-2 focus:ring-primary/25 disabled:bg-surface-container-low disabled:text-on-surface-variant",
    invalid ? "border-error ring-2 ring-error/20" : "border-outline",
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="type-label-lg text-on-surface">
        {label}
        {optional && <span className="ml-1 font-normal text-on-surface-variant">(optional)</span>}
      </label>
      {children}
      {error ? (
        <p className="animate-pop-in type-label-sm text-error">{error}</p>
      ) : (
        hint && <p className="type-label-sm text-on-surface-variant">{hint}</p>
      )}
    </div>
  );
}

/** Google Maps search (Places autocomplete, via our server) and "use my current location". */
function MapSearch({ onFill }: { onFill: (fill: AddressAutofill) => void }) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<"search" | "place" | "locate" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const token = useRef(newToken());
  const latest = useRef(0);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 3) return;
    const request = ++latest.current;
    const timer = setTimeout(async () => {
      setBusy("search");
      const result = await searchAddressAction(text, token.current);
      if (request !== latest.current) return; // a newer search is on its way
      setBusy(null);
      if (result.ok) {
        setSuggestions(result.data);
        setActive(-1);
        setOpen(true);
        setMessage(result.data.length ? null : "No matches. Try a nearby landmark or type the address below.");
      } else {
        setMessage(result.message);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  async function choose(suggestion: AddressSuggestion) {
    setOpen(false);
    setQuery(`${suggestion.mainText}, ${suggestion.secondaryText}`);
    setBusy("place");
    const result = await addressFromPlaceAction(suggestion.placeId, token.current);
    token.current = newToken(); // details end the billing session
    setBusy(null);
    if (result.ok) onFill(result.data);
    else setMessage(result.message);
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setMessage("Your browser can't share your location. Search or type the address instead.");
      return;
    }
    setBusy("locate");
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const result = await addressFromLocationAction(coords.latitude, coords.longitude);
        setBusy(null);
        if (result.ok && result.data) onFill(result.data);
        else setMessage(result.ok ? "We couldn't find an address here. Search or type it instead." : result.message);
      },
      () => {
        setBusy(null);
        setMessage("Location permission was denied. Search or type the address instead.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (event.key === "Enter" && active >= 0) {
      event.preventDefault();
      choose(suggestions[active]);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-surface-container-low p-gutter-sm">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label="Search for your address on Google Maps"
          placeholder="Search for your society, street or area"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < 3) setOpen(false);
          }}
          onKeyDown={onKeyDown}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          className={cn(inputClass(false), "pl-9")}
        />
        {(busy === "search" || busy === "place") && (
          <LoaderCircle className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-primary" aria-hidden="true" />
        )}
        {open && suggestions.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute inset-x-0 top-full z-10 mt-1 max-h-72 animate-pop-in overflow-y-auto rounded-md border border-outline-variant bg-surface-container-lowest py-1 shadow-lg"
          >
            {suggestions.map((suggestion, i) => (
              <li
                key={suggestion.placeId}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(suggestion)}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "flex cursor-pointer items-start gap-2.5 px-3 py-2",
                  i === active && "bg-primary/10",
                )}
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate type-label-lg text-on-surface">{suggestion.mainText}</span>
                  <span className="block truncate type-label-sm text-on-surface-variant">{suggestion.secondaryText}</span>
                </span>
              </li>
            ))}
            <li aria-hidden="true" className="px-3 pt-1 pb-0.5 text-right text-[10px] text-on-surface-variant">
              Powered by Google
            </li>
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={locate}
        disabled={busy === "locate"}
        className="group inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 type-label-lg text-primary motion-state-change hover:bg-primary/10 active:scale-95 disabled:opacity-60"
      >
        {busy === "locate" ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LocateFixed className="size-4 transition-transform duration-300 group-hover:rotate-90" aria-hidden="true" />
        )}
        Use my current location
      </button>
      {message && (
        <p role="status" className="type-label-sm text-on-surface-variant">
          {message}
        </p>
      )}
    </div>
  );
}
