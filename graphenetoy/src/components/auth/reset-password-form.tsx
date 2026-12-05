"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleCheck, LoaderCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AuthHeading, FormAlert, TextField } from "./primitives";

/**
 * Landing page for the reset link. Better Auth validates the emailed token, then
 * redirects here with `?token=…`, or `?error=INVALID_TOKEN` if it's expired or used.
 */
export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const linkError = params.get("error");

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [mismatch, setMismatch] = useState<string>();
  const [done, setDone] = useState(false);

  if (!token || linkError) {
    return (
      <section>
        <AuthHeading
          title="This link has expired"
          description="Reset links work once, for 1 hour. Ask for a new one from the sign-in page."
        />
        <Link href="/login" className={cn(buttonVariants({ size: "xl" }), "w-full")}>
          Back to sign in
        </Link>
      </section>
    );
  }

  if (done) {
    return (
      <section>
        <span className="mb-gutter-md flex size-10 items-center justify-center rounded-full bg-tertiary text-on-tertiary">
          <CircleCheck className="size-5" aria-hidden />
        </span>
        <div role="status">
          <AuthHeading
            title="Password updated"
            description="For your safety, we've signed you out on all devices. Sign in with your new password."
          />
        </div>
        <Link href="/login" replace className={cn(buttonVariants({ size: "xl" }), "w-full")}>
          Sign in
        </Link>
      </section>
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    setError(undefined);

    if (password !== String(form.get("confirm"))) {
      setMismatch("The passwords don't match.");
      return;
    }
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
    setPending(false);
    if (error) {
      setError(
        error.code === "INVALID_TOKEN"
          ? "This link has expired. Ask for a new one from the sign-in page."
          : error.code === "PASSWORD_TOO_SHORT"
            ? "Your password needs at least 8 characters."
            : (error.message ?? "We couldn't update your password. Please try again."),
      );
      return;
    }
    setDone(true);
  }

  return (
    <section>
      <AuthHeading title="Choose a new password" description="Use at least 8 characters." />
      <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <TextField
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          autoFocus
        />
        <TextField
          label="Confirm new password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          error={mismatch}
          onChange={() => setMismatch(undefined)}
        />
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <Button type="submit" size="xl" disabled={pending} aria-busy={pending || undefined} className="mt-gutter-sm w-full">
          {pending && <LoaderCircle className="animate-spin" aria-hidden />}
          {pending ? "Saving…" : "Save new password"}
        </Button>
      </form>
      <p className="mt-gutter-lg text-center type-body-md text-on-surface-variant">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </section>
  );
}
