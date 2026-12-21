import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { safeNextPath } from "@/lib/next-path";
import { getSession } from "@/server/authz";

/**
 * Wraps the sign-in and sign-up forms: someone who is already signed in never sees them and is
 * sent on to where they were going (`?next=`, if it's a path on this site) or the home page.
 * Reads the session, so it must render inside <Suspense> (Cache Components).
 */
export async function SignedOutOnly({
  searchParams,
  children,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  children: ReactNode;
}) {
  const session = await getSession();
  if (session) {
    const raw = (await searchParams).next;
    redirect(safeNextPath(Array.isArray(raw) ? raw[0] : raw));
  }
  return children;
}
