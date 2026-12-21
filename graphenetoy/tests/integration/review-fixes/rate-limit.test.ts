// Runs in its own process: the Redis settings are read once, so they are set before anything loads.
process.env.UPSTASH_REDIS_REST_URL = "http://127.0.0.1:9"; // nothing listens here, so every check fails fast
process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("#7 money paths fail closed in production when the limiter is down", () => {
  it("lets a request through when the limiter fails, by default (public reads)", async () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    const { enforceRateLimit } = await import("@/server/rate-limit");
    await assert.doesNotReject(enforceRateLimit("catalog.read", "t-open"));
  });
  it("refuses with SERVICE_UNAVAILABLE when failClosed and the limiter fails", async () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    const { enforceRateLimit } = await import("@/server/rate-limit");
    await assert.rejects(enforceRateLimit("checkout.place", "t-closed", undefined, { failClosed: true }), (e: { code?: string }) => e.code === "SERVICE_UNAVAILABLE");
    await assert.rejects(enforceRateLimit("coupons.check", "t-closed", undefined, { failClosed: true }), (e: { code?: string }) => e.code === "SERVICE_UNAVAILABLE");
  });
  it("still lets a failClosed policy through outside production (local development)", async () => {
    (process.env as Record<string, string>).NODE_ENV = "development";
    const { enforceRateLimit } = await import("@/server/rate-limit");
    await assert.doesNotReject(enforceRateLimit("checkout.place", "t-dev", undefined, { failClosed: true }));
  });
  it("the coupon offer lookups have their own, looser limit", async () => {
    const { RATE_LIMITS } = await import("@/server/rate-limit");
    assert.ok(RATE_LIMITS["coupons.offers"].requests > RATE_LIMITS["coupons.check"].requests);
  });
});
