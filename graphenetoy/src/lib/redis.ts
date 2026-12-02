import "server-only";
import { Redis } from "@upstash/redis";
import { getEnv } from "./env";

/**
 * Upstash Redis (RFC §5.5, §11.2): distributed rate limits and optional shared
 * cache only. Never the source of truth for stock, orders, payments or users.
 *
 * Returns null when Upstash isn't configured, so local development works without it.
 */

let client: Redis | null | undefined;

export function getRedis(): Redis | null {
  if (client !== undefined) return client;

  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = getEnv();
  client = url && token ? new Redis({ url, token }) : null;
  return client;
}
