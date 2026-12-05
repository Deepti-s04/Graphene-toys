"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { LoaderCircle, MailCheck, MailWarning } from "lucide-react";
import { signUp } from "@/lib/auth-client";
import { requestVerificationEmail, type VerificationEmailOutcome } from "@/lib/verification-email-client";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "./primitives";
import { nextPathFromLocation } from "@/lib/next-path";

type Created = { email: string; outcome: VerificationEmailOutcome };

export function SignupForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<Created>();
  const [resending, setResending] = useState(false);
  // Kept only to retry the verification email; never rendered or stored.
  const passwordRef = useRef("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    setError(undefined);
    setPending(true);

    const { error } = await signUp.email({
      name: String(form.get("name")).trim(),
      email,
      password,
      callbackURL: nextPathFromLocation(),
    });

    if (error) {
      setPending(false);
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
    // Send the link now and show what actually happened.
    passwordRef.current = password;
    const outcome = await requestVerificationEmail(email, password);
    setPending(false);
    setCreated({ email, outcome });
  }

  async function resend() {
    if (!created) return;
    setResending(true);
    const outcome = await requestVerificationEmail(created.email, passwordRef.current);
    setResending(false);
    setCreated({ email: created.email, outcome });
  }

  function startOver() {
    passwordRef.current = "";
    setCreated(undefined);
  }

  if (created) {
    const { email, outcome } = created;
    const sent = outcome.kind === "sent";
    const verified = outcome.kind === "already_verified";

    return (
      <div className="flex flex-col items-start gap-gutter-md rounded-lg bg-surface-container-low p-gutter-lg">
        <span
          className={
            sent || verified
              ? "flex size-10 items-center justify-center rounded-full bg-tertiary text-on-tertiary"
              : "flex size-10 items-center justify-center rounded-full bg-error-container text-on-error-container"
          }
        >
          {sent || verified ? <MailCheck className="size-5" aria-hidden /> : <MailWarning className="size-5" aria-hidden />}
        </span>

        <div role={sent || verified ? "status" : "alert"} className="flex flex-col gap-gutter-xs">
          {sent ? (
            <>
              <p className="type-title-md text-on-surface">Check your inbox</p>
              <p className="type-body-md text-on-surface-variant">
                We sent a link to <span className="font-semibold text-on-surface">{email}</span>. Open it within{" "}
                {outcome.expiresInHours} hours to finish creating your account.
              </p>
            </>
          ) : verified ? (
            <>
              <p className="type-title-md text-on-surface">Your email is verified</p>
              <p className="type-body-md text-on-surface-variant">You can sign in now.</p>
            </>
          ) : (
            <>
              <p className="type-title-md text-on-surface">Account created, but the email didn&apos;t send</p>
              <p className="type-body-md text-on-surface-variant">{outcome.message}</p>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm">
          {verified ? (
            <Link href="/login" className="type-body-md font-semibold text-primary underline-offset-4 hover:underline">
              Sign in
            </Link>
          ) : (
            <Button
              variant={sent ? "link" : "default"}
              className={sent ? "h-auto p-0 type-body-md" : undefined}
              onClick={resend}
              disabled={resending}
              aria-busy={resending || undefined}
            >
              {resending && <LoaderCircle className="animate-spin" aria-hidden />}
              {resending ? "Sending…" : sent ? "Didn't get it? Send again" : "Send the link again"}
            </Button>
          )}
          <Button variant="link" className="h-auto p-0 type-body-md" onClick={startOver}>
            Use a different email
          </Button>
        </div>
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
