"use client";

import { BadgeCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { phoneNumber } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const fieldClass =
  "w-full rounded-full bg-amber-50 px-4 py-2.5 font-body text-body-md text-light-on-surface shadow-sm outline-none transition-[background-color,box-shadow] duration-200 placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:ring-2 focus:ring-light-primary read-only:cursor-default read-only:text-light-on-surface-variant read-only:focus:ring-0";
const labelClass = "font-body text-label-sm text-light-on-surface-variant";
const buttonClass =
  "inline-flex shrink-0 items-center gap-2 rounded-full bg-light-primary px-4 py-2.5 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,opacity] duration-200 hover:bg-light-primary-container disabled:opacity-50";

/**
 * Sign-in phone number for the account page. A number only becomes the account's phone once an
 * OTP proves the shopper owns it (Better Auth `updatePhoneNumber`), and one number belongs to
 * one account: Better Auth refuses a number another account already holds. Delivery phone
 * numbers on addresses are separate and can repeat.
 *
 * Rendered inside the profile <form>, so it uses type="button" and handles Enter itself.
 */
export function PhoneVerify({ phone, verified }: { phone: string | null; verified: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<"number" | "code">("number");
  const [digits, setDigits] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  if (phone && verified) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className={labelClass}>Phone number</span>
        <div className="relative">
          <input value={phone} readOnly aria-label="Phone number" className={cn(fieldClass, "pr-28")} />
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center gap-1 font-body text-label-sm text-emerald-700">
            <BadgeCheck className="size-4" aria-hidden="true" /> Verified
          </span>
        </div>
      </div>
    );
  }

  const e164 = `+91${digits}`;

  async function sendCode() {
    setError(undefined);
    if (!/^[6-9]\d{9}$/.test(digits)) return setError("Enter a valid 10-digit mobile number.");
    setPending(true);
    const { error } = await phoneNumber.sendOtp({ phoneNumber: e164 });
    setPending(false);
    if (error) return setError(error.message ?? "We couldn't send a code. Please try again.");
    setStep("code");
  }

  async function verifyCode() {
    setError(undefined);
    if (code.length !== 6) return setError("Enter the 6-digit code.");
    setPending(true);
    const { error } = await phoneNumber.verify({ phoneNumber: e164, code, updatePhoneNumber: true });
    setPending(false);
    if (error) {
      const taken = error.code === "PHONE_NUMBER_EXIST" || /already exists/i.test(error.message ?? "");
      return setError(
        taken
          ? "This number is already linked to another account. Sign in with that account instead."
          : "That code didn't match. Check the SMS and try again.",
      );
    }
    router.refresh();
  }

  const submit = step === "number" ? sendCode : verifyCode;

  return (
    <div className="flex flex-col gap-1.5">
      <span className={labelClass}>Phone number {phone ? "(not verified)" : null}</span>
      <div className="flex gap-2">
        {step === "number" ? (
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center font-body text-body-md text-light-on-surface-variant">
              +91
            </span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              aria-label="Mobile number"
              placeholder="98765 43210"
              value={digits}
              onChange={(event) => setDigits(event.target.value.replace(/\D/g, "").slice(0, 10))}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void submit();
                }
              }}
              className={cn(fieldClass, "pl-13 tabular-nums")}
            />
          </div>
        ) : (
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Code sent to +91 ${digits}`}
            placeholder="6-digit code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void submit();
              }
            }}
            className={cn(fieldClass, "min-w-0 flex-1 tracking-[0.3em] tabular-nums placeholder:tracking-normal")}
          />
        )}
        <button type="button" onClick={() => void submit()} disabled={pending} className={buttonClass}>
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {step === "number" ? "Send code" : "Verify"}
        </button>
      </div>
      {step === "code" ? (
        <button
          type="button"
          onClick={() => {
            setStep("number");
            setCode("");
            setError(undefined);
          }}
          className="self-start font-body text-label-sm text-light-primary hover:underline"
        >
          Change number
        </button>
      ) : null}
      {error ? (
        <p role="alert" className="font-body text-label-sm text-light-secondary">
          {error}
        </p>
      ) : null}
    </div>
  );
}
