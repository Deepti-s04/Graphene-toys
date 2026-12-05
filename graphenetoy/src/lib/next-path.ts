/**
 * Where to send someone after signing in: the `?next=` path, if it's a path on this site.
 * Anything else (another host, `//evil.com`, backslashes, javascript:) falls back, so the
 * sign-in page can't be used as an open redirect.
 */
export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || /[\u0000-\u001f]/.test(raw)) {
    return fallback;
  }
  return raw;
}

/** Browser only: the validated `?next=` of the current page. */
export function nextPathFromLocation(fallback = "/"): string {
  if (typeof window === "undefined") return fallback;
  return safeNextPath(new URLSearchParams(window.location.search).get("next"), fallback);
}
