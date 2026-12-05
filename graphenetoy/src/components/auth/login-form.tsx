"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { authClient, signIn } from "@/lib/auth-client";
import { requestVerificationEmail, type VerificationEmailOutcome } from "@/lib/verification-email-client";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "./primitives";
import { nextPathFromLocation } from "@/lib/next-path";

type Alert = { tone: "error" | "info"; text: string } | null;

/** What to tell an unverified user, based on what the backend actually did. */
function unverifiedAlert(outcome: VerificationEmailOutcome, email: string): Alert {
  switch (outcome.kind) {
    case "sent":
      return {
        tone: "info",
        text: `Please verify your email first. We've sent a new link to ${email}. It works for ${outcome.expiresInHours} hours.`,
      };
    case "already_verified":
      return { tone: "info", text: "Your email is now verified. Please sign in again." };
    case "rate_limited":
      return { tone: "info", text: `Please verify your email first. ${outcome.message}` };
    case "not_sent":
      return { tone: "error", text: `Please verify your email first. ${outcome.message}` };
    default:
      return { tone: "error", text: outcome.message };
  }
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [alert, setAlert] = useState<Alert>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setAlert(null);
    setPending(true);

    const { error } = await signIn.email({
      email,
      password: String(form.get("password")),
      rememberMe: true,
    });

    if (!error) {
      // Sign-in is a one-way door: back must not return to this form.
      router.replace(nextPathFromLocation());
      router.refresh();
      return;
    }
    if (error.code === "EMAIL_NOT_VERIFIED") {
      // The password was right; send a fresh link and report what really happened.
      const outcome = await requestVerificationEmail(email, String(form.get("password")));
      setPending(false);
      setAlert(unverifiedAlert(outcome, email));
      return;
    }
    setPending(false);
    setAlert({
      tone: "error",
      text:
        error.code === "INVALID_EMAIL_OR_PASSWORD"
            ? "That email and password don't match. Check them and try again."
            : (error.message ?? "We couldn't sign you in. Please try again."),
    });
  }

  async function onForgotPassword() {
    setAlert(null);
    if (!email.includes("@")) {
      setEmailError("Enter your email, then select “Forgot password?” again.");
      return;
    }
    setResetPending(true);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setResetPending(false);
    setAlert(
      error
        ? { tone: "error", text: error.message ?? "We couldn't send a reset link. Please try again." }
        : { tone: "info", text: `If ${email} has an account, we've sent it a reset link.` },
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setEmailError(undefined);
        }}
        error={emailError}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        aside={
          <Button
            type="button"
            variant="link"
            onClick={onForgotPassword}
            disabled={resetPending}
            className="h-auto p-0 type-body-md"
          >
            {resetPending ? "Sending…" : "Forgot password?"}
          </Button>
        }
      />

      {alert && <FormAlert tone={alert.tone}>{alert.text}</FormAlert>}

      <Button type="submit" size="xl" disabled={pending} aria-busy={pending || undefined} className="mt-gutter-sm w-full">
        {pending && <LoaderCircle className="animate-spin" aria-hidden />}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
