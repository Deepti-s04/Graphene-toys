import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Reset password · Graphene Toys",
  // The URL carries a one-time token: keep it out of search results.
  robots: { index: false, follow: false },
  // ...and out of the Referer header sent to any other site.
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return (
    // The form reads the token from the URL, which is only known at request time.
    <Suspense fallback={<div className="h-80" aria-hidden />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
