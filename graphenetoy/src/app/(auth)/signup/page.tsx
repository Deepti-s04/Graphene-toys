import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthPanel } from "@/components/auth/auth-panel";
import { SignedOutOnly } from "@/components/auth/signed-out-only";

export const metadata: Metadata = { title: "Create account · Graphene Toys", robots: { index: false, follow: true } };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <Suspense fallback={<div className="h-96" aria-hidden="true" />}>
      <SignedOutOnly searchParams={searchParams}>
        <AuthPanel mode="signup" />
      </SignedOutOnly>
    </Suspense>
  );
}
