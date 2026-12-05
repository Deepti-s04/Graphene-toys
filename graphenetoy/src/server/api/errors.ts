import "server-only";

/**
 * Stable application error codes (RFC §8.1). Clients branch on `code`, never on
 * `message`. Add a code here before using it, so the list stays the contract.
 */
export const ERROR_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  /** The email provider rejected or failed the send; safe to retry later. */
  EMAIL_NOT_SENT: 503,
  /** The payment couldn't be confirmed (bad signature, failed or not yet captured). */
  PAYMENT_NOT_VERIFIED: 402,
  /** A provider (Razorpay, Google Maps) isn't configured or didn't answer; retry later. */
  SERVICE_UNAVAILABLE: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

/** Field-level problems, keyed by input path (e.g. "pageSize", "items.0.quantity"). */
export type FieldErrors = Record<string, string[]>;

/** Throw from services or handlers; `handle()` turns it into the error envelope. */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: { fields?: FieldErrors; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = "AppError";
    this.status = ERROR_STATUS[code];
  }
}

export const notFound = (what = "Resource") => new AppError("NOT_FOUND", `${what} not found.`);
