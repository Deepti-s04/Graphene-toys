import "server-only";
import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { getEnv } from "./env";
import { getRedis } from "./redis";

/**
 * Redis-backed rate limits (RFC §11.2, §12) for login, registration, password
 * reset, search abuse, coupon checks and checkout creation.
 *
 * Without Upstash configured, limits are skipped in development and test, and
 * fail closed in production.
 */

const POLICIES = {
  auth: { limit: 10, window: "1 m" },
  passwordReset: { limit: 5, window: "15 m" },
  search: { limit: 60, window: "1 m" },
  coupon: { limit: 10, window: "1 m" },
  checkout: { limit: 5, window: "1 m" },
} as const satisfies Record<string, { limit: number; window: Duration }>;

export type RateLimitPolicy = keyof typeof POLICIES;

export type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  /** Unix ms when the window resets. */
  reset: number;
};

const limiters = new Map<RateLimitPolicy, Ratelimit>();

function getLimiter(policy: RateLimitPolicy): Ratelimit | null {
  const redis = getRedis();
  if (!redis) return null;

  let limiter = limiters.get(policy);
  if (!limiter) {
    const { limit, window } = POLICIES[policy];
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, window),
      prefix: `graphenetoy:rl:${policy}`,
    });
    limiters.set(policy, limiter);
  }
  return limiter;
}

/**
 * @param identifier A stable, non-sensitive key such as user id or client IP.
 *   Don't pass raw emails or tokens.
 */
export async function rateLimit(
  policy: RateLimitPolicy,
  identifier: string,
): Promise<RateLimitResult> {
  const limiter = getLimiter(policy);

  if (!limiter) {
    if (getEnv().NODE_ENV === "production") {
      throw new Error("Rate limiting requires UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.");
    }
    const { limit } = POLICIES[policy];
    return { success: true, limit, remaining: limit, reset: Date.now() };
  }

  const { success, limit, remaining, reset } = await limiter.limit(identifier);
  return { success, limit, remaining, reset };
}
