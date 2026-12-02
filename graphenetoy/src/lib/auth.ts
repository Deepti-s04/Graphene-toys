import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { getEnv } from "./env";
import { prisma } from "./prisma";
import { sendEmail } from "@/server/providers/email";

/**
 * Better Auth server config: the sole identity/session system (RFC §5.2).
 * Mounted at /api/auth/[...all]. Sessions are database-backed.
 */

const env = getEnv();

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.BETTER_AUTH_URL],

  database: prismaAdapter(prisma, { provider: "postgresql" }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your GrapheneToy password",
        text: `Reset your password: ${url}`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your GrapheneToy email",
        text: `Verify your email: ${url}`,
      });
    },
  },

  plugins: [
    // Roles: "customer" by default; "admin" for store operators. Role is server-controlled.
    admin({ defaultRole: "customer", adminRoles: ["admin"] }),
    // Must be last: lets Server Actions set auth cookies.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
