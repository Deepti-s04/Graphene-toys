/**
 * Browser helper for POST /api/account/verification-email. Returns the backend's real
 * outcome so the forms can say exactly what happened.
 */

export type VerificationEmailOutcome =
  | { kind: "sent"; expiresInHours: number }
  | { kind: "already_verified" }
  | { kind: "rate_limited"; message: string; retryAfterSeconds: number | null }
  | { kind: "not_sent"; message: string }
  | { kind: "invalid_credentials"; message: string }
  | { kind: "error"; message: string };

export async function requestVerificationEmail(email: string, password: string): Promise<VerificationEmailOutcome> {
  let response: Response;
  try {
    response = await fetch("/api/account/verification-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return { kind: "error", message: "We couldn't reach the server. Check your connection and try again." };
  }

  const body = await response.json().catch(() => null);
  if (response.ok && body?.status === "sent") return { kind: "sent", expiresInHours: body.expiresInHours };
  if (response.ok && body?.status === "already_verified") return { kind: "already_verified" };

  const message: string = body?.error?.message ?? "Something went wrong. Please try again.";
  switch (body?.error?.code) {
    case "RATE_LIMITED": {
      const retry = Number(response.headers.get("Retry-After"));
      return { kind: "rate_limited", message, retryAfterSeconds: Number.isFinite(retry) && retry > 0 ? retry : null };
    }
    case "EMAIL_NOT_SENT":
      return { kind: "not_sent", message };
    case "INVALID_CREDENTIALS":
      return { kind: "invalid_credentials", message };
    default:
      return { kind: "error", message };
  }
}
