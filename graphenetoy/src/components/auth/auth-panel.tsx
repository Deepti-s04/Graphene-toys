"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LoaderCircle, Smartphone } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { LoginForm } from "./login-form";
import { PhoneSignIn } from "./phone-sign-in";
import { AuthHeading, FormAlert, GoogleIcon, OrDivider } from "./primitives";
import { SignupForm } from "./signup-form";
import { nextPathFromLocation } from "@/lib/next-path";

type Mode = "login" | "signup";

/** White fill on the cream page marks these as controls; the hairline alone is too faint. */
const quickOptionClass =
  "w-full bg-surface-container-lowest hover:bg-surface-container-low motion-state-change";

const COPY: Record<Mode, { title: string; description: string; switchText: string; switchLink: string; switchHref: string }> = {
  login: {
    title: "Sign in",
    description: "Welcome back to Graphene Toys.",
    switchText: "New to Graphene Toys?",
    switchLink: "Create an account",
    switchHref: "/signup",
  },
  signup: {
    title: "Create your account",
    description: "Save favourites, track orders and check out faster.",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/login",
  },
};

/**
 * Layout follows the supplied reference: heading → quick options → "or" → email form →
 * switch link → terms. Google and phone come first because they're the fastest paths.
 */
export function AuthPanel({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [view, setView] = useState<"options" | "phone">("options");
  const [googlePending, setGooglePending] = useState(false);
  const [googleError, setGoogleError] = useState<string>();
  const copy = COPY[mode];

  async function onGoogle() {
    setGoogleError(undefined);
    setGooglePending(true);
    const { error } = await signIn.social({ provider: "google", callbackURL: nextPathFromLocation() });
    // Success redirects to Google, so we only get here on failure.
    if (error) {
      setGooglePending(false);
      setGoogleError("Google sign-in isn't available right now. Use email or phone instead.");
    }
  }

  if (view === "phone") {
    return (
      <section>
        <Button
          variant="ghost"
          onClick={() => setView("options")}
          className="mb-gutter-md -ml-2.5 type-body-md text-on-surface-variant"
        >
          <ArrowLeft aria-hidden />
          Other ways to {mode === "login" ? "sign in" : "sign up"}
        </Button>
        <AuthHeading title="Continue with phone" description="We'll text you a 6-digit code." />
        <PhoneSignIn />
        <Terms />
      </section>
    );
  }

  return (
    <section>
      <AuthHeading title={copy.title} description={copy.description} />

      <div className="flex flex-col gap-gutter-sm">
        <Button variant="outline" size="xl" onClick={onGoogle} disabled={googlePending} className={quickOptionClass}>
          {googlePending ? <LoaderCircle className="animate-spin" aria-hidden /> : <GoogleIcon />}
          Continue with Google
        </Button>
        <Button variant="outline" size="xl" onClick={() => setView("phone")} className={quickOptionClass}>
          <Smartphone aria-hidden />
          Continue with phone
        </Button>
        {googleError && <FormAlert tone="error">{googleError}</FormAlert>}
      </div>

      <OrDivider />

      {mode === "login" ? <LoginForm /> : <SignupForm />}

      <p className="mt-gutter-lg text-center type-body-md text-on-surface-variant">
        {copy.switchText}{" "}
        <Link
          href={copy.switchHref}
          replace
          onClick={(event) => {
            // Keep "?next=" (e.g. back to /checkout) when switching between sign in and sign up.
            const next = nextPathFromLocation("");
            if (!next) return;
            event.preventDefault();
            router.replace(`${copy.switchHref}?next=${encodeURIComponent(next)}`);
          }}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {copy.switchLink}
        </Link>
      </p>

      <Terms />
    </section>
  );
}

function Terms() {
  return (
    <p className="mt-gutter-md text-center type-label-sm text-on-surface-variant">
      By continuing, you agree to our{" "}
      <Link href="/terms" className="underline underline-offset-4 hover:text-on-surface">
        Terms of service
      </Link>
      .
    </p>
  );
}
