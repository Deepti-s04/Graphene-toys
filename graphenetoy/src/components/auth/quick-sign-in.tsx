"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleUserRound, LoaderCircle, Smartphone } from "lucide-react";
import { phoneNumber, signIn } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { FormStatus, inputClass } from "./fields";

const secondaryButton =
  "flex h-[42px] items-center justify-center gap-2 rounded-full border border-border bg-cream-strong text-[15px] transition-[background-color,transform] duration-150 ease-out hover:bg-cream active:scale-[0.98] outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";

/**
 * Google + phone-OTP sign-in (ADR-009). The Stitch design shows "Apple"; Apple isn't a
 * configured provider, so that slot is the phone OTP flow (UI-spec.md §6).
 */
export function QuickSignIn() {
  const router = useRouter();
  const [googlePending, setGooglePending] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [step, setStep] = useState<"number" | "code">("number");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const e164 = `+91${phone.replace(/\D/g, "")}`;

  async function onGoogle() {
    setError(undefined);
    setGooglePending(true);
    const { error } = await signIn.social({ provider: "google", callbackURL: "/" });
    // On success the browser is redirected to Google; we only land here on failure.
    if (error) {
      setGooglePending(false);
      setError("Google sign-in isn't available right now. Try email or phone instead.");
    }
  }

  async function onPhoneSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setPending(true);

    if (step === "number") {
      const { error } = await phoneNumber.sendOtp({ phoneNumber: e164 });
      setPending(false);
      if (error) return setError(error.message ?? "We couldn't send a code. Check the number.");
      setStep("code");
      return;
    }

    const { error } = await phoneNumber.verify({ phoneNumber: e164, code });
    setPending(false);
    if (error) return setError("That code didn't match. Check the SMS and try again.");
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="mt-5">
      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={onGoogle} disabled={googlePending} className={secondaryButton}>
          {googlePending ? (
            <LoaderCircle className="size-[18px] animate-spin" aria-hidden />
          ) : (
            <CircleUserRound className="size-[18px] text-brand-red" aria-hidden />
          )}
          Google
        </button>
        <button
          type="button"
          onClick={() => setPhoneOpen((v) => !v)}
          aria-expanded={phoneOpen}
          aria-controls="phone-sign-in"
          className={cn(secondaryButton, phoneOpen && "border-brand-blue bg-cream")}
        >
          <Smartphone className="size-[18px]" aria-hidden />
          Phone
        </button>
      </div>

      {error && !phoneOpen && (
        <div className="mt-3">
          <FormStatus kind="error">{error}</FormStatus>
        </div>
      )}

      {phoneOpen && (
        <form
          id="phone-sign-in"
          onSubmit={onPhoneSubmit}
          className="mt-3 flex flex-col gap-3 rounded-2xl border border-border bg-cream-strong p-4"
        >
          {step === "number" ? (
            <label className="flex flex-col gap-2 text-[14px] font-semibold">
              Mobile number
              <span className="flex gap-2">
                <span className="flex h-[46px] items-center rounded-2xl border border-input bg-card px-3 text-[14px] font-normal text-muted-foreground">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  pattern="[0-9 ]{10,11}"
                  placeholder="98765 43210"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={cn(inputClass, "bg-card font-normal")}
                />
              </span>
            </label>
          ) : (
            <label className="flex flex-col gap-2 text-[14px] font-semibold">
              <span className="flex items-baseline justify-between gap-3">
                6-digit code sent to {e164}
                <button
                  type="button"
                  onClick={() => {
                    setStep("number");
                    setCode("");
                    setError(undefined);
                  }}
                  className="rounded text-[13px] font-normal text-brand-blue underline-offset-4 hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Change number
                </button>
              </span>
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="••••••"
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className={cn(inputClass, "bg-card font-normal tracking-[0.3em] tabular-nums")}
              />
            </label>
          )}

          {error && <FormStatus kind="error">{error}</FormStatus>}

          <button
            type="submit"
            disabled={pending}
            className="flex h-[46px] items-center justify-center gap-2 rounded-full bg-brand-blue font-heading text-[16px] text-white transition-colors hover:bg-[#004f8f] outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/35 disabled:opacity-80"
          >
            {pending && <LoaderCircle className="size-[18px] animate-spin" aria-hidden />}
            {step === "number" ? "Send my code" : "Verify & sign in"}
          </button>
        </form>
      )}
    </div>
  );
}
