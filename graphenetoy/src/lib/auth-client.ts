import { createAuthClient } from "better-auth/react";
import { adminClient } from "better-auth/client/plugins";

/**
 * Better Auth browser client. Same-origin, so no baseURL needed.
 * UI checks based on this are for display only; the server re-checks every
 * protected read and mutation (RFC §12).
 */
export const authClient = createAuthClient({
  plugins: [adminClient()],
});

export const { signIn, signUp, signOut, useSession } = authClient;
