import "server-only";

import { AppError, type ErrorCode, type FieldErrors } from "./errors";

/**
 * Server Action results. Actions are public endpoints (rule 7) and their thrown errors
 * are hidden from the browser in production, so they return this envelope instead:
 * the same stable codes as the JSON API (ADR-012).
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; message: string; fields?: FieldErrors };

export async function runAction<T>(label: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof AppError) {
      return { ok: false, code: error.code, message: error.message, fields: error.details?.fields };
    }
    console.error(`[action] ${label} failed`, error);
    return { ok: false, code: "INTERNAL_ERROR", message: "Something went wrong on our side. Please try again." };
  }
}
