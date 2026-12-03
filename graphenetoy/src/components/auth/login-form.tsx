"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LogIn } from "lucide-react";
import { authClient, signIn } from "@/lib/auth-client";
import { Field, FormStatus, PrimaryCta } from "./fields";

type Status = { kind: "error" | "success"; text: string } | null;

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [emailError, setEmailError] = useState<string>();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus(null);
    setPending(true);

    const { error } = await signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
      rememberMe: form.get("remember") === "on",
    });

    setPending(false);
    if (!error) {
      router.replace("/");
      router.refresh();
      return;
    }
    setStatus({
      kind: "error",
      text:
        error.code === "EMAIL_NOT_VERIFIED"
          ? "Please verify your email first — we've sent you a fresh link."
          : error.code === "INVALID_EMAIL_OR_PASSWORD"
            ? "That email and password don't match. Check them and try again."
            : (error.message ?? "We couldn't sign you in. Please try again."),
    });
  }

  async function onForgotPassword() {
    setStatus(null);
    if (!email || !email.includes("@")) {
      setEmailError("Enter your email above, then tap “Forgot password?” again.");
      return;
    }
    setEmailError(undefined);
    setResetPending(true);
    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    });
    setResetPending(false);
    setStatus(
      error
        ? { kind: "error", text: error.message ?? "We couldn't send a reset link. Please try again." }
        : { kind: "success", text: `If ${email} has an account, a reset link is on its way.` },
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field
        label="Parent Email Address"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="maya.sharma@email.com"
        required
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setEmailError(undefined);
        }}
        error={emailError}
      />
      <Field
        label="Secret Password"
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Your password"
        required
        minLength={8}
        aside={
          <button
            type="button"
            onClick={onForgotPassword}
            disabled={resetPending}
            className="rounded text-[12.5px] text-brand-blue underline-offset-4 hover:underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
          >
            {resetPending ? "Sending…" : "Forgot password?"}
          </button>
        }
      />

      <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[14px] text-foreground/85">
        <span className="relative flex size-[18px] items-center justify-center">
          <input
            type="checkbox"
            name="remember"
            defaultChecked
            className="peer size-[18px] cursor-pointer appearance-none rounded-full border-2 border-border bg-card transition-colors checked:border-brand-blue checked:bg-brand-blue outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          />
          <Check
            className="pointer-events-none absolute size-3 stroke-[3.5] text-white opacity-0 peer-checked:opacity-100"
            aria-hidden
          />
        </span>
        Keep me signed in on this device
      </label>

      {status && <FormStatus kind={status.kind}>{status.text}</FormStatus>}

      <PrimaryCta
        tone="blue"
        icon={<LogIn className="size-5" aria-hidden />}
        pending={pending}
        pendingLabel="Logging in…"
      >
        Log In to Play Club
      </PrimaryCta>
    </form>
  );
}
