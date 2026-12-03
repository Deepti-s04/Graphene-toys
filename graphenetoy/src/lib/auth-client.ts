import { createAuthClient } from "better-auth/react";
import { adminClient, lastLoginMethodClient, phoneNumberClient } from "better-auth/client/plugins";

/**
 * Better Auth browser client. Same-origin, so no baseURL needed.
 * UI checks based on this are for display only; the server re-checks every
 * protected read and mutation (RFC §12).
 *
 * Sign-in: `signIn.email`, `signIn.social({ provider: "google" })`,
 * `signIn.phoneNumber` (after `phoneNumber.sendOtp` + `phoneNumber.verify`).
 */
export const authClient = createAuthClient({
  plugins: [adminClient(), phoneNumberClient(), lastLoginMethodClient()],
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  phoneNumber,
  getLastUsedLoginMethod,
  isLastUsedLoginMethod,
  clearLastUsedLoginMethod,
} = authClient;
