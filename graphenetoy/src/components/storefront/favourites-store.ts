"use client";

// Saved toys ("favourites"), kept in localStorage on this device and synced across tabs,
// like the bag (bag-store.ts). Holds sample-toy ids and catalogue product ids. Saving them
// to the account waits on the wishlist table (TSE-DB-001 §12); see ADR-017.

const STORAGE_KEY = "graphene:favourites:v1";
const MAX = 200;
const EMPTY: ReadonlySet<string> = new Set();

let cached: { raw: string | null; set: ReadonlySet<string> } | null = null;
const listeners = new Set<() => void>();

function read(): ReadonlySet<string> {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cached?.set ?? EMPTY;
  }
  if (cached && cached.raw === raw) return cached.set;
  let set: ReadonlySet<string> = EMPTY;
  try {
    const ids: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(ids)) {
      set = new Set(ids.filter((id): id is string => typeof id === "string" && id.length <= 64).slice(0, MAX));
    }
  } catch {
    // corrupt value: start empty
  }
  cached = { raw, set };
  return set;
}

export function subscribeFavourites(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const getFavouritesSnapshot = (): ReadonlySet<string> => read();
export const getServerFavouritesSnapshot = (): ReadonlySet<string> => EMPTY;

/** Adds or removes an id; returns whether it's saved afterwards. */
export function toggleFavourite(id: string): boolean {
  const next = new Set(read());
  const saved = !next.has(id);
  if (saved) next.add(id);
  else next.delete(id);
  const raw = next.size ? JSON.stringify([...next].slice(-MAX)) : null;
  cached = { raw, set: next };
  try {
    if (raw) window.localStorage.setItem(STORAGE_KEY, raw);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage blocked: keep the in-memory copy
  }
  for (const listener of listeners) listener();
  return saved;
}
