import "server-only";
import { getSession, isAdmin } from "@/server/authz";
import type { Session } from "@/lib/auth";
import { AppError } from "./errors";

/**
 * Access checks for JSON routes. Unlike the page helpers in `authz.ts`, these throw
 * 401/403 instead of redirecting. Call them at the start of every protected handler.
 */

export async function requireApiUser(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return session;
}

export async function requireApiAdmin(): Promise<Session> {
  const session = await requireApiUser();
  if (!isAdmin(session)) throw new AppError("FORBIDDEN", "You don't have access to this.");
  return session;
}
