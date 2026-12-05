import "server-only";
import { AppError, type ErrorCode, type FieldErrors } from "./errors";

/**
 * Response helpers for Route Handlers (RFC §8.1).
 *
 * Success: the resource itself, e.g. `{ items, page, pageSize, total }`.
 * Error:   `{ error: { code, message, fields? } }` with a matching HTTP status.
 * Stack traces and database errors never reach the client; they are logged.
 */

export type ErrorBody = { error: { code: ErrorCode; message: string; fields?: FieldErrors } };

type HandlerContext<P> = { params: Promise<P> };

/**
 * HTTP cache policy. Product listings and details carry live stock and prices, so they
 * use `private` (no shared cache); the server-side content cache keeps them fast.
 */
export const CACHE = {
  /** Personal or live data (cart, orders, account). */
  private: "private, no-store",
  /**
   * Slow-changing public data (category tree, brands): the CDN may reuse a response
   * for 60s and serve it stale for 5 more minutes while it refreshes.
   */
  publicShort: "public, s-maxage=60, stale-while-revalidate=300",
} as const;

export function ok<T>(data: T, init?: { status?: number; cache?: string; headers?: HeadersInit }) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", init?.cache ?? CACHE.private);
  return Response.json(data, { status: init?.status ?? 200, headers });
}

export function fail(error: AppError) {
  const headers = new Headers({ "Cache-Control": CACHE.private });
  if (error.details?.retryAfterSeconds !== undefined) {
    headers.set("Retry-After", String(error.details.retryAfterSeconds));
  }
  const body: ErrorBody = {
    error: { code: error.code, message: error.message, fields: error.details?.fields },
  };
  return Response.json(body, { status: error.status, headers });
}

/**
 * Wraps a Route Handler: runs it, maps `AppError` to the envelope, and turns anything
 * else into a logged 500 without leaking internals.
 *
 *   export const GET = handle(async (request, { params }) => ok(await getThing((await params).id)));
 */
export function handle<P = Record<string, never>>(
  fn: (request: Request, context: HandlerContext<P>) => Promise<Response>,
) {
  return async (request: Request, context: HandlerContext<P>): Promise<Response> => {
    try {
      return await fn(request, context);
    } catch (error) {
      if (error instanceof AppError) return fail(error);
      console.error(`[api] ${request.method} ${new URL(request.url).pathname} failed`, error);
      return fail(new AppError("INTERNAL_ERROR", "Something went wrong. Please try again."));
    }
  };
}
