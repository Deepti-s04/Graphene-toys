import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "./env";

/**
 * One Prisma Client per runtime process (RFC §5.4, §11.3).
 * Runtime traffic uses DATABASE_URL (Neon pooled endpoint). Migrations use DIRECT_URL
 * via prisma7.config.ts. Reuse in development stops hot reload from opening new pools.
 */

// `unknown`: in development the cached client may come from an older generated class.
const globalForPrisma = globalThis as unknown as { prisma?: unknown };

function createPrismaClient() {
  const env = getEnv();
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
  return new PrismaClient({
    adapter,
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

/**
 * In development, reuse the cached client only if it comes from the current generated
 * code. After `prisma generate` (e.g. a new model), hot reload loads a new PrismaClient
 * class; an instance of the old class would be missing the new models
 * ("Cannot read properties of undefined (reading 'groupBy')"), so replace it.
 */
function devClient(): PrismaClient {
  const cached = globalForPrisma.prisma;
  if (cached instanceof PrismaClient) return cached;
  // Close the stale client's connection pool.
  if (cached && typeof (cached as { $disconnect?: unknown }).$disconnect === "function") {
    void (cached as { $disconnect: () => Promise<void> }).$disconnect().catch(() => {});
  }
  const fresh = createPrismaClient();
  globalForPrisma.prisma = fresh;
  return fresh;
}

export const prisma = process.env.NODE_ENV === "production" ? createPrismaClient() : devClient();
