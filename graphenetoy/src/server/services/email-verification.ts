import "server-only";
import { createEmailVerificationToken } from "better-auth/api";
import { auth } from "@/lib/auth";
import { AppError } from "@/server/api/errors";
import { VERIFY_EMAIL_LINK_HOURS, verifyEmailTemplate } from "@/server/emails/templates";
import { sendEmailNotification } from "@/server/services/notifications";
import { enforceRateLimit } from "@/server/rate-limit";

/**
 * Sends the email-verification link inside the request and reports the real result,
 * so the sign-up and sign-in forms never claim "we sent you a link" when the provider
 * refused it.
 *
 * Better Auth's own sign-up/sign-in sends run after the response (`after()`), so their
 * responses can't carry the outcome; `sendOnSignUp`/`sendOnSignIn` are off and the
 * forms call this instead.
 *
 * Privacy: the result is only revealed to someone who proves the password, so it says
 * nothing about which emails have accounts that the sign-in endpoint doesn't already.
 */

export type VerificationEmailResult = { status: "sent"; expiresInHours: number } | { status: "already_verified" };

const INVALID_CREDENTIALS = () =>
  new AppError("INVALID_CREDENTIALS", "That email and password don't match. Check them and try again.");

export async function sendVerificationEmailForCredentials(input: {
  email: string;
  password: string;
}): Promise<VerificationEmailResult> {
  const email = input.email.trim().toLowerCase();
  await enforceRateLimit("auth.verification-email.email", email);

  const ctx = await auth.$context;
  const found = await ctx.internalAdapter.findUserByEmail(email, { includeAccounts: true });
  const hash = found?.accounts.find((account) => account.providerId === "credential")?.password;
  if (!found || !hash) {
    // Same work as a real check, so timing doesn't reveal whether the account exists.
    await ctx.password.hash(input.password);
    throw INVALID_CREDENTIALS();
  }
  if (!(await ctx.password.verify({ hash, password: input.password }))) throw INVALID_CREDENTIALS();

  const { user } = found;
  if (user.emailVerified) return { status: "already_verified" };

  await enforceRateLimit(
    "auth.verification-email.send",
    user.id,
    "We've sent a few links already. Check your inbox and spam folder, or try again in a few minutes.",
  );

  const expiresIn = VERIFY_EMAIL_LINK_HOURS * 60 * 60;
  const token = await createEmailVerificationToken(ctx.secret, user.email, undefined, expiresIn, { userId: user.id });
  // Same link Better Auth builds: its /verify-email endpoint checks the token, marks the
  // email verified, signs the user in and redirects to callbackURL.
  const url = `${ctx.baseURL}/verify-email?token=${token}&callbackURL=${encodeURIComponent("/")}`;

  try {
    await sendEmailNotification({
      templateKey: "auth.verify-email",
      to: user.email,
      userId: user.id,
      email: verifyEmailTemplate({ name: user.name, url }),
    });
  } catch (error) {
    // Already recorded as FAILED in Notification with the provider's error code.
    console.error("[email-verification] Send failed", error);
    throw new AppError(
      "EMAIL_NOT_SENT",
      "We couldn't send the verification email right now. Please try again in a few minutes.",
    );
  }
  return { status: "sent", expiresInHours: VERIFY_EMAIL_LINK_HOURS };
}
