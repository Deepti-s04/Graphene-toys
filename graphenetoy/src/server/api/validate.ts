import "server-only";
import { z } from "zod";
import { AppError, type FieldErrors } from "./errors";

/**
 * Runtime validation for every request input (RFC §8.1). Unknown query keys are
 * ignored; known keys must be valid or the request fails with VALIDATION_ERROR.
 */

export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    (fields[key] ??= []).push(issue.message);
  }
  throw new AppError("VALIDATION_ERROR", "Some of the request values are invalid.", { fields });
}

/** Query string → plain object. Empty values count as absent, so `?brand=` is ignored. */
export function parseQuery<S extends z.ZodType>(schema: S, url: string | URL): z.infer<S> {
  const params = new URL(url).searchParams;
  const raw: Record<string, string> = {};
  for (const [key, value] of params) {
    if (value.trim() !== "") raw[key] = value;
  }
  return parseOrThrow(schema, raw);
}

/** JSON body, rejecting malformed JSON with the same envelope. */
export async function parseJson<S extends z.ZodType>(schema: S, request: Request): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "The request body must be valid JSON.");
  }
  return parseOrThrow(schema, body);
}

/** Slugs are lowercase words joined by hyphens; anything else can't match a row. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Must be a valid slug.");
