import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "@/lib/redis";
import { AppError } from "@/server/api/errors";

/**
 * Distributed rate limits on Upstash Redis (RFC §11.2). Counters are shared across
 * every Vercel instance, which an in-memory limiter can't do.
 *
 * Fails open: if Redis is not configured, slow (> 1s) or down, the request is allowed
 * and the problem logged. Public catalogue reads should never break because of the
 * limiter. Policies that must fail closed (e.g. checkout) should get their own wrapper.
 */

type Policy = { requests: number; window: `${number} ${"s" | "m" | "h"}` };

export const RATE_LIMITS = {
  /** Listing and full-text search: the most expensive public query. */
  "catalog.search": { requests: 60, window: "1 m" },
  /** Product detail, categories, brands: mostly served from cache. */
  "catalog.read": { requests: 240, window: "1 m" },
  /** Verification-email endpoint checks a password, so cap guesses per IP and per email. */
  "auth.verification-email.ip": { requests: 20, window: "10 m" },
  "auth.verification-email.email": { requests: 10, window: "10 m" },
  /** Actual sends per account, after the password is proven: stops inbox flooding. */
  "auth.verification-email.send": { requests: 3, window: "15 m" },
  /** Placing orders, per user: each one reserves stock and may create a Razorpay order. */
  "checkout.place": { requests: 10, window: "10 m" },
  /** Payment confirmation calls, per user. */
  "checkout.verify": { requests: 30, window: "10 m" },
  /** Coupon code checks and offer lookups, per user: stops code guessing. */
  "coupons.check": { requests: 20, window: "10 m" },
  /** Writing, editing or deleting reviews, per user. */
  "reviews.write": { requests: 10, window: "10 m" },
  /** Saving addresses, per user. */
  "account.address": { requests: 20, window: "10 m" },
  /** Adding, editing or removing kids' play profiles, per user. */
  "account.kids": { requests: 30, window: "10 m" },
  /** Landing page "Browse for <kid>" reading the shopper's kids, per user. */
  "account.kids.read": { requests: 60, window: "1 m" },
  /** Google Maps lookups (autocomplete, place, reverse geocode, PIN code), per user: billed per call. */
  "maps.lookup": { requests: 90, window: "1 m" },
  /** Weather mood for the bestsellers scene, per IP. Cached upstream, so this is generous. */
  "weather.lookup": { requests: 30, window: "1 m" },
} as const satisfies Record<string, Policy>;

export type RateLimitName = keyof typeof RATE_LIMITS;

const limiters = new Map<RateLimitName, Ratelimit>();
// Blocked identifiers are remembered in memory until their window resets, which
// saves a Redis round trip for clients that keep retrying.
const blockedCache = new Map<string, number>();

function getLimiter(name: RateLimitName): Ratelimit | null {
  const redis = getRedis();
  if (!redis) return null;
  let limiter = limiters.get(name);
  if (!limiter) {
    const { requests, window } = RATE_LIMITS[name];
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(requests, window),
      prefix: `rl:${name}`,
      ephemeralCache: blockedCache,
      timeout: 1000,
      analytics: false,
    });
    limiters.set(name, limiter);
  }
  return limiter;
}

/** Best-effort client identity. On Vercel the first X-Forwarded-For entry is the client. */
export function clientIp(request: Request): string {
  return clientIpFromHeaders(request.headers);
}

/** Same as `clientIp`, for Server Actions, which get headers from `headers()` instead. */
export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip") || "unknown";
}

/** Throws RATE_LIMITED (429 + Retry-After) when `identifier` is over the policy. */
export async function enforceRateLimit(
  name: RateLimitName,
  identifier: string,
  message = "Too many requests. Please wait a moment and try again.",
): Promise<void> {
  const limiter = getLimiter(name);
  if (!limiter) return;

  let result;
  try {
    result = await limiter.limit(identifier);
  } catch (error) {
    console.error(`[rate-limit] ${name} check failed; allowing request`, error);
    return;
  }
  if (result.success) return;

  const retryAfterSeconds = Math.max(1, Math.ceil((result.reset - Date.now()) / 1000));
  throw new AppError("RATE_LIMITED", message, {
    retryAfterSeconds,
  });
}
