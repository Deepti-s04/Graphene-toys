"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { phoneNumber } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { authInputClass, FormAlert } from "./primitives";
import { nextPathFromLocation } from "@/lib/next-path";

/**
 * Phone OTP (ADR-009). Signs in an existing account or creates one on verification,
 * so the same flow serves /login and /signup.
 */
export function PhoneSignIn() {
  const router = useRouter();
  const [step, setStep] = useState<"number" | "code">("number");
  const [digits, setDigits] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  const e164 = `+91${digits}`;
  const display = digits.replace(/(\d{5})(\d{0,5})/, "$1 $2").trim();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    if (step === "number") {
      if (digits.length !== 10) return setError("Enter your 10-digit mobile number.");
      setPending(true);
      const { error } = await phoneNumber.sendOtp({ phoneNumber: e164 });
      setPending(false);
      if (error) return setError(error.message ?? "We couldn't send a code. Please try again.");
      setStep("code");
      return;
    }

    if (code.length !== 6) return setError("Enter the 6-digit code from the SMS.");
    setPending(true);
    const { error } = await phoneNumber.verify({ phoneNumber: e164, code });
    if (error) {
      setPending(false);
      return setError("That code didn't match. Check the SMS and try again.");
    }
    router.replace(nextPathFromLocation());
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md" noValidate>
      {step === "number" ? (
        <div className="flex flex-col gap-gutter-sm">
          <Label htmlFor="phone" className="type-label-lg text-on-surface">
            Mobile number
          </Label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center type-body-lg text-on-surface-variant">
              +91
            </span>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              autoFocus
              placeholder="98765 43210"
              value={display}
              onChange={(e) => setDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
              aria-invalid={error ? true : undefined}
              className={cn(authInputClass, "pl-13 tabular-nums")}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-baseline justify-between gap-gutter-md">
            <Label htmlFor="otp" className="type-label-lg text-on-surface">
              Code sent to +91 {display}
            </Label>
            <Button
              type="button"
              variant="link"
              className="h-auto p-0 type-body-md"
              onClick={() => {
                setStep("number");
                setCode("");
                setError(undefined);
              }}
            >
              Change
            </Button>
          </div>
          <Input
            id="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            placeholder="6-digit code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            aria-invalid={error ? true : undefined}
            className={cn(authInputClass, "tracking-[0.3em] tabular-nums placeholder:tracking-normal")}
          />
        </div>
      )}

      {error && <FormAlert tone="error">{error}</FormAlert>}

      <Button type="submit" size="xl" disabled={pending} aria-busy={pending || undefined} className="mt-gutter-sm w-full">
        {pending && <LoaderCircle className="animate-spin" aria-hidden />}
        {step === "number" ? (pending ? "Sending code…" : "Send code") : pending ? "Verifying…" : "Verify and continue"}
      </Button>
    </form>
  );
}
