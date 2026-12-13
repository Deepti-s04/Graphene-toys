import "server-only";

import { createHash } from "node:crypto";

import { getEnv } from "@/lib/env";

/**
 * Cloudinary adapter (product photos). No SDK: uploads go straight from the admin's
 * browser to Cloudinary with a short-lived signature made here, so image bytes never pass
 * through our server and the API secret never reaches the browser.
 *
 * Signature = SHA-1 of the sorted `key=value&…` parameters followed by the API secret.
 */

export const PRODUCT_IMAGE_FOLDER = "graphene-toys/products";
export const ALLOWED_IMAGE_FORMATS = "jpg,jpeg,png,webp,avif";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function credentials() {
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = getEnv();
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

export function isCloudinaryConfigured(): boolean {
  return credentials() !== null;
}

function sign(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(toSign + apiSecret).digest("hex");
}

export type UploadSignature = {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
};

/** Everything the browser needs for one signed upload. Valid for about an hour on Cloudinary's side. */
export function createUploadSignature(): UploadSignature | null {
  const creds = credentials();
  if (!creds) return null;
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { allowed_formats: ALLOWED_IMAGE_FORMATS, folder: PRODUCT_IMAGE_FOLDER, timestamp };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${creds.cloudName}/image/upload`,
    apiKey: creds.apiKey,
    timestamp,
    folder: PRODUCT_IMAGE_FOLDER,
    allowedFormats: ALLOWED_IMAGE_FORMATS,
    signature: sign(params, creds.apiSecret),
  };
}

/** Deletes photos from Cloudinary. Best effort: a failure is logged, never thrown. */
export async function destroyCloudinaryImages(publicIds: string[]): Promise<void> {
  const creds = credentials();
  if (!creds || publicIds.length === 0) return;
  await Promise.all(
    publicIds.map(async (publicId) => {
      try {
        const timestamp = Math.floor(Date.now() / 1000);
        const body = new URLSearchParams({
          public_id: publicId,
          timestamp: String(timestamp),
          api_key: creds.apiKey,
          signature: sign({ public_id: publicId, timestamp }, creds.apiSecret),
        });
        const response = await fetch(`https://api.cloudinary.com/v1_1/${creds.cloudName}/image/destroy`, {
          method: "POST",
          body,
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) console.warn(`[cloudinary] destroy ${publicId} returned ${response.status}`);
      } catch (error) {
        console.warn(`[cloudinary] destroy ${publicId} failed`, error);
      }
    }),
  );
}
