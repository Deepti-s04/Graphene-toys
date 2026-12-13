"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Banknote, Check, CreditCard, Landmark, MapPin, Pencil, Plus, ShieldCheck, Smartphone, UserRound } from "lucide-react";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { AddressDto } from "@/modules/addresses/types";
import { COD_ADVANCE_PERCENT, COD_FEE_PAISE, COD_MAX_ORDER_PAISE, type PaymentChoice } from "@/modules/checkout/constants";

// Step sections of /checkout: delivery address and payment method.

export function StepCard({
  step,
  title,
  done,
  action,
  children,
}: {
  step: number;
  title: string;
  done?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`step-${step}-title`}
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md sm:p-gutter-lg"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 id={`step-${step}-title`} className="flex items-center gap-2.5 type-title-lg text-on-surface">
          <span
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-full type-label-lg transition-colors duration-300",
              done ? "bg-tertiary text-white" : "bg-primary/10 text-primary",
            )}
          >
            {done ? <Check key="done" className="size-4 animate-pop-in" strokeWidth={3} aria-hidden="true" /> : step}
          </span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const ADDRESS_PREVIEW = 3;

export function AddressSection({
  signedIn,
  mapsEnabled,
  addresses,
  selectedId,
  onSelect,
  onAdd,
  onEdit,
}: {
  signedIn: boolean;
  mapsEnabled: boolean;
  addresses: AddressDto[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onEdit: (address: AddressDto) => void;
}) {
  const [showAll, setShowAll] = useState(false);

  if (!signedIn) {
    return (
      <StepCard step={1} title="Delivery address">
        <div className="flex flex-col items-start gap-gutter-sm rounded-md bg-surface-container-low p-gutter-md sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2.5 type-body-md text-on-surface">
            <UserRound className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            Sign in to choose where we deliver. Your bag stays saved.
          </p>
          <div className="flex shrink-0 gap-2">
            <Link
              href="/login?next=%2Fcheckout"
              className="inline-flex h-10 items-center rounded-full bg-primary px-5 type-label-lg text-on-primary motion-state-change hover:bg-primary/90 active:scale-95"
            >
              Sign in
            </Link>
            <Link
              href="/signup?next=%2Fcheckout"
              className="inline-flex h-10 items-center rounded-full border border-outline px-5 type-label-lg text-on-surface motion-state-change hover:bg-surface-container active:scale-95"
            >
              Create account
            </Link>
          </div>
        </div>
      </StepCard>
    );
  }

  // Keep the selected address visible even when the list is collapsed.
  const selectedIndex = addresses.findIndex((a) => a.id === selectedId);
  const visible =
    showAll || addresses.length <= ADDRESS_PREVIEW
      ? addresses
      : selectedIndex >= ADDRESS_PREVIEW
        ? [...addresses.slice(0, ADDRESS_PREVIEW - 1), addresses[selectedIndex]]
        : addresses.slice(0, ADDRESS_PREVIEW);

  return (
    <StepCard step={1} title="Delivery address" done={Boolean(selectedId)}>
      {addresses.length === 0 ? (
        <button
          type="button"
          onClick={onAdd}
          className="group flex flex-col items-center gap-2 rounded-md border-2 border-dashed border-outline-variant px-gutter-md py-gutter-lg text-center motion-state-change hover:border-primary hover:bg-primary/5 active:scale-[0.99]"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
            <MapPin className="size-5" aria-hidden="true" />
          </span>
          <span className="type-title-md text-on-surface">Add a delivery address</span>
          <span className="type-body-md text-on-surface-variant">
            {mapsEnabled ? "Search on Google Maps or type it in." : "Type it in once."} We&apos;ll save it to your account.
          </span>
        </button>
      ) : (
        <>
          <div role="radiogroup" aria-label="Choose a delivery address" className="flex flex-col gap-gutter-sm">
            {visible.map((address) => {
              const selected = address.id === selectedId;
              return (
                <div
                  key={address.id}
                  className={cn(
                    "relative flex gap-gutter-sm rounded-md border p-gutter-sm motion-state-change sm:p-gutter-md",
                    selected
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-outline-variant hover:border-outline hover:bg-surface-container-low",
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelect(address.id)}
                    className="flex min-w-0 flex-1 items-start gap-gutter-sm text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-primary"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        selected ? "border-primary" : "border-outline",
                      )}
                    >
                      {selected && <span className="size-2.5 animate-pop-in rounded-full bg-primary" />}
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="type-title-md text-on-surface">{address.fullName}</span>
                        <span className="rounded-full bg-surface-container px-2 py-0.5 type-label-sm text-on-surface-variant">
                          {address.label}
                        </span>
                        {address.isDefault && (
                          <span className="rounded-full bg-tertiary/10 px-2 py-0.5 type-label-sm text-tertiary">Default</span>
                        )}
                      </span>
                      <span className="type-body-md text-on-surface-variant">
                        {[address.line1, address.line2, address.landmark].filter(Boolean).join(", ")}
                      </span>
                      <span className="type-body-md text-on-surface-variant">
                        {address.city}, {address.state} {address.pincode}
                      </span>
                      <span className="type-label-sm text-on-surface-variant tabular-nums">Phone: +91 {address.phone}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(address)}
                    aria-label={`Edit address for ${address.fullName}`}
                    className="relative z-10 inline-flex h-8 shrink-0 items-center gap-1 self-start rounded-full px-2.5 type-label-sm text-primary motion-state-change hover:bg-primary/10"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Edit
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onAdd}
              className="group inline-flex items-center gap-1.5 rounded-full px-2 py-1 type-label-lg text-primary motion-state-change hover:bg-primary/10 active:scale-95"
            >
              <Plus className="size-4 transition-transform duration-200 group-hover:rotate-90" aria-hidden="true" />
              Add a new address
            </button>
            {addresses.length > ADDRESS_PREVIEW && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="type-label-lg text-on-surface-variant underline-offset-4 hover:text-primary hover:underline"
              >
                {showAll ? "Show fewer" : `Show all ${addresses.length} addresses`}
              </button>
            )}
          </div>
        </>
      )}
    </StepCard>
  );
}

const PAYMENT_OPTIONS: {
  value: PaymentChoice;
  label: string;
  detail: string;
  icon: typeof Smartphone;
}[] = [
  { value: "UPI", label: "UPI", detail: "Google Pay, PhonePe, Paytm, BHIM or any UPI app", icon: Smartphone },
  { value: "CARD", label: "Credit or debit card", detail: "Visa, Mastercard, RuPay and American Express", icon: CreditCard },
  { value: "NETBANKING", label: "Net banking", detail: "All major Indian banks", icon: Landmark },
  {
    value: "COD",
    label: "Cash on Delivery",
    detail: `Pay ${COD_ADVANCE_PERCENT}% online now, the rest in cash on delivery · ${formatInr(COD_FEE_PAISE)} fee`,
    icon: Banknote,
  },
];

export function PaymentSection({
  choice,
  onChange,
  codAllowed,
  onlineEnabled,
}: {
  choice: PaymentChoice | null;
  onChange: (choice: PaymentChoice) => void;
  codAllowed: boolean;
  onlineEnabled: boolean;
}) {
  return (
    <StepCard step={2} title="Payment method" done={Boolean(choice)}>
      <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
        {PAYMENT_OPTIONS.map(({ value, label, detail, icon: Icon }) => {
          const disabled = value === "COD" ? !codAllowed : !onlineEnabled;
          const reason =
            value === "COD"
              ? `Available on orders up to ${formatInr(COD_MAX_ORDER_PAISE)}`
              : "Online payment isn't set up yet";
          const selected = choice === value && !disabled;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-disabled={disabled}
              disabled={disabled}
              onClick={() => onChange(value)}
              className={cn(
                "group flex items-start gap-gutter-sm rounded-md border p-gutter-sm text-left motion-state-change sm:p-gutter-md",
                selected
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-outline-variant enabled:hover:border-outline enabled:hover:bg-surface-container-low enabled:active:scale-[0.99]",
                disabled && "cursor-not-allowed opacity-55",
              )}
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-full transition-[background-color,color,scale] duration-200",
                  selected ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant group-enabled:group-hover:scale-105",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="type-title-md text-on-surface">{label}</span>
                <span className="type-label-sm text-on-surface-variant">{disabled ? reason : detail}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="flex items-center gap-2 type-label-sm text-on-surface-variant">
        <ShieldCheck className="size-4 shrink-0 text-tertiary" aria-hidden="true" />
        Online payments are handled by Razorpay. We never see your card details or UPI PIN.
      </p>
    </StepCard>
  );
}
