import "server-only";
import { headers } from "next/headers";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { auth, type Session } from "@/lib/auth";

/**
 * Authorization helpers (RFC module "authz", §5.3, §12).
 *
 * Call these at every protected data/mutation boundary: pages, Server Actions,
 * Route Handlers. Proxy redirects and hidden UI are not a security boundary.
 *
 * Reads the session cookie, so with Cache Components any component using these
 * must render inside a <Suspense> boundary.
 *
 * Route Handlers serving JSON should call getSession() and return 401/403 themselves
 * rather than use the redirecting helpers.
 */

export const SIGN_IN_PATH = "/login";

export async function getSession(): Promise<Session | null> {
  // A session is only meaningful for a real request. Better Auth checks the session's
  // expiry against `new Date()`, and with partialPrefetching Next can otherwise run this
  // during a (runtime) prerender, where reading the current time is a blocking error.
  await connection();
  return auth.api.getSession({ headers: await headers() });
}

export function isAdmin(session: Session | null): boolean {
  return session?.user.role === "admin";
}

/** Signed-in user, or redirect to sign-in. */
export async function requireUser(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(SIGN_IN_PATH);
  return session;
}

/** Signed-in admin. Non-admins get a 404 so admin routes aren't revealed. */
export async function requireAdmin(): Promise<Session> {
  const session = await requireUser();
  if (!isAdmin(session)) notFound();
  return session;
}
