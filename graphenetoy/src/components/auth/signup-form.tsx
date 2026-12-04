"use client";

import { useState } from "react";
import { LoaderCircle, MailCheck } from "lucide-react";
import { signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "./primitives";

export function SignupForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    setError(undefined);
    setPending(true);

    const { error } = await signUp.email({
      name: String(form.get("name")).trim(),
      email,
      password: String(form.get("password")),
      callbackURL: "/",
    });

    setPending(false);
    if (error) {
      setError(
        error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
          ? "That email already has an account. Sign in instead."
          : error.code === "PASSWORD_TOO_SHORT"
            ? "Your password needs at least 8 characters."
            : (error.message ?? "We couldn't create your account. Please try again."),
      );
      return;
    }
    // Email verification is required (src/lib/auth.ts), so the account isn't usable yet.
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className="flex flex-col items-start gap-gutter-md rounded-lg bg-surface-container-low p-gutter-lg">
        <span className="flex size-10 items-center justify-center rounded-full bg-tertiary text-on-tertiary">
          <MailCheck className="size-5" aria-hidden />
        </span>
        <div role="status" className="flex flex-col gap-gutter-xs">
          <p className="type-title-md text-on-surface">Check your inbox</p>
          <p className="type-body-md text-on-surface-variant">
            We sent a link to <span className="font-semibold text-on-surface">{sentTo}</span>. Open it to
            finish creating your account.
          </p>
        </div>
        <Button variant="link" className="h-auto p-0 type-body-md" onClick={() => setSentTo(undefined)}>
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
      <TextField label="Your name" name="name" autoComplete="name" required maxLength={80} />
      <TextField label="Email" name="email" type="email" autoComplete="email" required />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        aria-describedby="password-hint"
      />
      <p id="password-hint" className="-mt-gutter-sm type-label-sm text-on-surface-variant">
        At least 8 characters.
      </p>

      {error && <FormAlert tone="error">{error}</FormAlert>}

      <Button type="submit" size="xl" disabled={pending} aria-busy={pending || undefined} className="mt-gutter-sm w-full">
        {pending && <LoaderCircle className="animate-spin" aria-hidden />}
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
