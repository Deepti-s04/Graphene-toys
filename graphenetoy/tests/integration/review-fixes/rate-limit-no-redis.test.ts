// Own process: Redis is not configured at all.
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;

import assert from "node:assert/strict";
import { describe, it } from "node:test";

describe("#7 with no Redis configured", () => {
  it("production refuses a failClosed policy, but not an ordinary one", async () => {
    (process.env as Record<string, string>).NODE_ENV = "production";
    const { enforceRateLimit } = await import("@/server/rate-limit");
    await assert.rejects(enforceRateLimit("checkout.verify", "u", undefined, { failClosed: true }), (e: { code?: string }) => e.code === "SERVICE_UNAVAILABLE");
    await assert.doesNotReject(enforceRateLimit("catalog.search", "ip"));
  });
  it("development works without Redis for every policy", async () => {
    (process.env as Record<string, string>).NODE_ENV = "development";
    const { enforceRateLimit } = await import("@/server/rate-limit");
    await assert.doesNotReject(enforceRateLimit("checkout.verify", "u", undefined, { failClosed: true }));
  });
});
