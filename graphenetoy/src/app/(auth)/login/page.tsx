import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthPanel } from "@/components/auth/auth-panel";
import { SignedOutOnly } from "@/components/auth/signed-out-only";

export const metadata: Metadata = { title: "Sign in · Graphene Toys", robots: { index: false, follow: true } };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    // The session is read per request. Signed-in visitors are redirected before the form shows.
    <Suspense fallback={<div className="h-96" aria-hidden="true" />}>
      <SignedOutOnly searchParams={searchParams}>
        <AuthPanel mode="login" />
      </SignedOutOnly>
    </Suspense>
  );
}
