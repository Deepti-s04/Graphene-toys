import { loadEnvConfig } from "@next/env";
import { defineConfig } from "prisma/config";

// Load .env / .env.local the same way Next.js does, so one env file serves both.
loadEnvConfig(process.cwd());

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx jiti prisma/seed.ts",
  },
  datasource: {
    // Migrations need a direct (unpooled) connection on Neon (RFC §11.3, Appendix B).
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
