"use client";

import { useState } from "react";
import { Bike, Blocks, PartyPopper, Rocket, type LucideIcon } from "lucide-react";
import { signUp } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { Field, FormStatus, PrimaryCta } from "./fields";

type AgeBand = "3-5" | "6-8" | "9-12";

const BUDDIES: { value: AgeBand; label: string; Icon: LucideIcon; tint: string }[] = [
  { value: "3-5", label: "Ages 3–5", Icon: Blocks, tint: "bg-[#fff1c7] text-[#9a6b00]" },
  { value: "6-8", label: "Ages 6–8", Icon: Bike, tint: "bg-[#dcf2e2] text-[#1e6b34]" },
  { value: "9-12", label: "Ages 9–12", Icon: Rocket, tint: "bg-[#d8ebf8] text-brand-blue" },
];

/**
 * The chosen age band is kept on this device for storefront personalisation only.
 * It is not stored on the account yet: see UI-spec.md §8 (open items).
 */
const BUDDY_STORAGE_KEY = "graphene:play-buddy";

type Status = { kind: "error" | "success"; text: string } | null;

export function SignupForm() {
  const [buddy, setBuddy] = useState<AgeBand>("3-5");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const email = String(form.get("email"));
    setStatus(null);
    setPending(true);

    const { error } = await signUp.email({
      name: String(form.get("name")).trim(),
      email,
      password: String(form.get("password")),
      callbackURL: "/",
    });

    setPending(false);
    if (error) {
      setStatus({
        kind: "error",
        text:
          error.code === "USER_ALREADY_EXISTS" ||
          error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
            ? "That email already has a Play Club account. Try logging in instead."
            : error.code === "PASSWORD_TOO_SHORT"
              ? "Your password needs at least 8 characters."
              : (error.message ?? "We couldn't create your account. Please try again."),
      });
      return;
    }

    try {
      localStorage.setItem(BUDDY_STORAGE_KEY, buddy);
    } catch {
      // Storage can be unavailable (private mode); the preference is optional.
    }
    formEl.reset();
    setStatus({
      kind: "success",
      text: `Almost there! We've emailed a link to ${email}. Open it to start playing.`,
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
        <Field
          label="Parent / Guardian Name"
          name="name"
          autoComplete="name"
          placeholder="Maya Sharma"
          required
          maxLength={80}
        />
        <Field
          label="Email Address"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="maya@email.com"
          required
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[14px] font-semibold">Pick Your Kid&rsquo;s Play Buddy</legend>
        <div className="grid grid-cols-3 gap-2">
          {BUDDIES.map(({ value, label, Icon, tint }) => (
            <label
              key={value}
              className={cn(
                "flex min-h-[52px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-[13.5px] transition-colors sm:flex-row sm:justify-start sm:gap-2.5 sm:px-2",
                "has-focus-visible:ring-3 has-focus-visible:ring-ring/40",
                buddy === value
                  ? "border-2 border-brand-blue-deep bg-cream"
                  : "border-border bg-card hover:bg-cream/60",
              )}
            >
              <input
                type="radio"
                name="buddy"
                value={value}
                checked={buddy === value}
                onChange={() => setBuddy(value)}
                className="sr-only"
              />
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tint)}>
                <Icon className="size-[18px]" aria-hidden />
              </span>
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field
        label="Create Password"
        name="password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        required
        minLength={8}
      />

      {status && <FormStatus kind={status.kind}>{status.text}</FormStatus>}

      <PrimaryCta
        tone="red"
        icon={<PartyPopper className="size-5" aria-hidden />}
        pending={pending}
        pendingLabel="Creating account…"
      >
        Create Play Club Account
      </PrimaryCta>
    </form>
  );
}
