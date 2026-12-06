import "server-only";

import { runAction, type ActionResult } from "@/server/api/action";
import { requireApiAdmin } from "@/server/api/session";

/**
 * Every admin Server Action is a public endpoint (rule 7), so each one re-checks the session
 * here and gets the acting admin's id for audit rows. Hidden UI and proxy redirects are not
 * the security boundary.
 */
export async function adminAction<T>(label: string, fn: (adminId: string) => Promise<T>): Promise<ActionResult<T>> {
  return runAction(`admin.${label}`, async () => {
    const session = await requireApiAdmin();
    return fn(session.user.id);
  });
}

export const PAGE_SIZE = 20;

export function pageParam(value: string | undefined): number {
  const n = Number.parseInt(value ?? "1", 10);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}
