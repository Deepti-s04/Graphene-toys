import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { after } from "next/server";
import { admin, lastLoginMethod, phoneNumber } from "better-auth/plugins";
import { getEnv } from "./env";
import { prisma } from "./prisma";
import {
  RESET_PASSWORD_LINK_HOURS,
  VERIFY_EMAIL_LINK_HOURS,
  resetPasswordTemplate,
  verifyEmailTemplate,
} from "@/server/emails/templates";
import { sendEmailNotification } from "@/server/services/notifications";
import { sendOtpSms } from "@/server/providers/sms";

/**
 * Better Auth server config: the sole identity/session system (RFC §5.2).
 * Mounted at /api/auth/[...all]. Sessions are database-backed.
 *
 * Sign-in methods: email/password, Google OAuth, and phone OTP. Phone sign-up has no
 * password; verifying the OTP creates the account directly with a temporary email
 * (`<phone>@phone.graphenetoy.invalid`), swapped for a real one later if the user adds it.
 */

const env = getEnv();

/** Phone-only accounts get this placeholder email domain; never send mail to it. */
const PHONE_PLACEHOLDER_EMAIL_DOMAIN = "@phone.graphenetoy.invalid";
const isDeliverable = (email: string) => !email.endsWith(PHONE_PLACEHOLDER_EMAIL_DOMAIN);

/**
 * Addresses the site is served from. On Vercel the same deployment answers on its own address, its
 * branch address and the production domain, and a sign-in started on one of them must be trusted.
 */
function trustedSiteOrigins(): string[] {
  const hosts = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL];
  return [...new Set([env.BETTER_AUTH_URL, ...hosts.filter((h): h is string => Boolean(h)).map((h) => `https://${h}`)])];
}

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: trustedSiteOrigins(),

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
    resetPasswordTokenExpiresIn: RESET_PASSWORD_LINK_HOURS * 60 * 60,
    // A reset is often a "someone may have my password" moment: sign out everywhere.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      if (!isDeliverable(user.email)) return;
      await sendEmailNotification({
        templateKey: "auth.reset-password",
        to: user.email,
        userId: user.id,
        email: resetPasswordTemplate({ name: user.name, url }),
      });
    },
  },

  emailVerification: {
    // Sign-up and sign-in don't send here: Better Auth sends after the response, so the
    // form couldn't tell whether it worked. The forms call POST
    // /api/account/verification-email instead, which sends inside the request and reports
    // the real outcome (src/server/services/email-verification.ts).
    sendOnSignUp: false,
    sendOnSignIn: false,
    autoSignInAfterVerification: true,
    expiresIn: VERIFY_EMAIL_LINK_HOURS * 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      if (!isDeliverable(user.email)) return;
      await sendEmailNotification({
        templateKey: "auth.verify-email",
        to: user.email,
        userId: user.id,
        email: verifyEmailTemplate({ name: user.name, url }),
      });
    },
  },

  advanced: {
    // Auth emails are sent after the response (Next.js `after`): the response time no
    // longer reveals whether an account exists, and Vercel keeps the function alive
    // until the send finishes.
    backgroundTasks: { handler: (task) => after(task) },
  },

  plugins: [
    // Roles: "customer" by default; "admin" for store operators. Role is server-controlled.
    admin({ defaultRole: "customer", adminRoles: ["admin"] }),

    // Phone OTP sign-in/sign-up. No password: verifying the OTP is the authentication.
    phoneNumber({
      sendOTP: async ({ phoneNumber, code }) => {
        await sendOtpSms({ to: phoneNumber, code });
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
