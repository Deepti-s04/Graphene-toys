import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { admin, lastLoginMethod, phoneNumber } from "better-auth/plugins";
import { getEnv } from "./env";
import { prisma } from "./prisma";
import { sendEmail } from "@/server/providers/email";
import { sendSms } from "@/server/providers/sms";

/**
 * Better Auth server config: the sole identity/session system (RFC §5.2).
 * Mounted at /api/auth/[...all]. Sessions are database-backed.
 *
 * Sign-in methods: email/password, Google OAuth, and phone OTP. Phone sign-up has no
 * password; verifying the OTP creates the account directly with a temporary email
 * (`<phone>@phone.graphenetoy.invalid`), swapped for a real one later if the user adds it.
 */

const env = getEnv();

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.BETTER_AUTH_URL],

  database: prismaAdapter(prisma, { provider: "postgresql" }),

  // Google sign-in is hidden until both are configured (see .env.example).
  socialProviders:
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : undefined,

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

    // Phone OTP sign-in/sign-up. No password: verifying the OTP is the authentication.
    phoneNumber({
      sendOTP: async ({ phoneNumber, code }) => {
        await sendSms({ to: phoneNumber, text: `Your GrapheneToy verification code is ${code}` });
      },
      signUpOnVerification: {
        getTempEmail: (phoneNumber) => `${phoneNumber}@phone.graphenetoy.invalid`,
        getTempName: (phoneNumber) => phoneNumber,
      },
    }),

    // Tracks which method (email/google/phone-number) was used last, via a client-read
    // cookie only — not persisted on the user row.
    lastLoginMethod(),

    // Must be last: lets Server Actions set auth cookies.
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
