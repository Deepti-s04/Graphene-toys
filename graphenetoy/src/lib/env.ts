import "server-only";
import { z } from "zod";

/**
 * Server environment, validated with Zod (RFC §8.1, Appendix B).
 *
 * Core variables (database, auth) are required. Provider credentials are optional
 * until each integration goes live; their adapters call `requireEnv()` and fail
 * with a clear message when a needed value is missing.
 *
 * Never import this from a Client Component; secrets must not reach the browser.
 */

const optionalString = z.string().min(1).optional();
const optionalUrl = z.url().optional();

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Database: Neon pooled URL for runtime; direct URL for migrations (prisma7.config.ts).
  DATABASE_URL: z.url(),
  DIRECT_URL: optionalUrl,

  // Better Auth
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.url(),

  // Upstash Redis: rate limits and optional shared cache only, never source of truth.
  UPSTASH_REDIS_REST_URL: optionalUrl,
  UPSTASH_REDIS_REST_TOKEN: optionalString,

  // Google OAuth (Better Auth social provider). Google sign-in is hidden until both are set.
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,

  // Resend transactional email (src/server/providers/email.ts). EMAIL_FROM must be a
  // sender on a domain verified in Resend, e.g. "Graphene Toys <hello@mail.example.in>".
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: optionalString,
  EMAIL_REPLY_TO: z.email().optional(),

  // 2Factor.in SMS OTP (src/server/providers/sms.ts). TWOFACTOR_OTP_TEMPLATE is the DLT-approved
  // template name in the 2Factor dashboard; unset uses 2Factor's shared default template.
  TWOFACTOR_API_KEY: optionalString,
  TWOFACTOR_OTP_TEMPLATE: optionalString,

  // Inngest: not needed for the local Inngest Dev Server.
  INNGEST_EVENT_KEY: optionalString,
  INNGEST_SIGNING_KEY: optionalString,

  // Razorpay
  RAZORPAY_KEY_ID: optionalString,
  RAZORPAY_KEY_SECRET: optionalString,
  RAZORPAY_WEBHOOK_SECRET: optionalString,

  // Google Maps Platform: Places API (New) + Geocoding API, called from the server only
  // (src/server/providers/google-maps.ts). Restrict the key to those two APIs.
  GOOGLE_MAPS_API_KEY: optionalString,

  // Delhivery B2C
  DELHIVERY_API_TOKEN: optionalString,
  DELHIVERY_BASE_URL: optionalUrl,
  DELHIVERY_WEBHOOK_HEADER_NAME: optionalString,
  DELHIVERY_WEBHOOK_HEADER_VALUE: optionalString,
  DELHIVERY_PICKUP_LOCATION_NAME: optionalString,
  // "false" sends real shipments to Delhivery. Anything else (including unset) is a dry run:
  // the request is built and shown but never sent (src/modules/shipping/service.ts).
  DELHIVERY_DRY_RUN: optionalString,
  // "false" turns off automatic shipment creation when an order is confirmed (the admin button still works).
  DELHIVERY_AUTO_CREATE: optionalString,
  // Parcel size until products carry their own weight: grams, and centimetres.
  DELHIVERY_DEFAULT_WEIGHT_G: optionalString,
  DELHIVERY_DEFAULT_LENGTH_CM: optionalString,
  DELHIVERY_DEFAULT_WIDTH_CM: optionalString,
  DELHIVERY_DEFAULT_HEIGHT_CM: optionalString,
  // WhatsApp Business (Meta Cloud API) for shipment updates. Off until the client has a business
  // account and approved message templates (src/server/providers/whatsapp.ts).
  WHATSAPP_ENABLED: optionalString,
  WHATSAPP_PHONE_NUMBER_ID: optionalString,
  WHATSAPP_ACCESS_TOKEN: optionalString,
  // Cloudinary (product photos). Uploads are signed here; the secret never reaches the browser.
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

/** Validated server environment. Parsed once, on first use. */
export function getEnv(): ServerEnv {
  if (cached) return cached;

  // Treat empty strings (`KEY=` in .env files) as unset.
  const raw: Record<string, string | undefined> = Object.fromEntries(
    Object.entries(process.env).filter(([, value]) => value !== ""),
  );

  // On Vercel every deployment has its own address, so BETTER_AUTH_URL may be left unset there:
  // production uses the project's production domain, previews use that deployment's own address.
  // Setting BETTER_AUTH_URL explicitly (for example to a custom domain) always wins.
  if (!raw.BETTER_AUTH_URL) {
    const host = raw.VERCEL_ENV === "production" ? (raw.VERCEL_PROJECT_PRODUCTION_URL ?? raw.VERCEL_URL) : raw.VERCEL_URL;
    if (host) raw.BETTER_AUTH_URL = `https://${host}`;
  }

  const result = serverEnvSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid environment configuration:\n${issues}\nSee .env.example for the expected variables.`,
    );
  }

  cached = result.data;
  return cached;
}

/**
 * Returns the named variables, throwing if any are missing.
 * Use in provider adapters so an unconfigured integration fails loudly when used,
 * not at app start-up.
 */
export function requireEnv<const K extends keyof ServerEnv>(
  ...keys: K[]
): { [P in K]-?: NonNullable<ServerEnv[P]> } {
  const env = getEnv();
  const missing = keys.filter((key) => env[key] === undefined);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  return Object.fromEntries(keys.map((key) => [key, env[key]])) as {
    [P in K]-?: NonNullable<ServerEnv[P]>;
  };
}
