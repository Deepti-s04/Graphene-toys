"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { authClient, signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "./primitives";

type Alert = { tone: "error" | "info"; text: string } | null;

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
      router.replace("/");
      router.refresh();
      return;
    }
    setPending(false);
    setAlert({
      tone: "error",
      text:
        error.code === "EMAIL_NOT_VERIFIED"
          ? "Please verify your email first. We've sent you a new link."
          : error.code === "INVALID_EMAIL_OR_PASSWORD"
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
