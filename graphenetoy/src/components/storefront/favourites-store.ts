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
    if (event.key === STORAGE_KEY || event.key === ITEMS_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const getFavouritesSnapshot = (): ReadonlySet<string> => read();
export const getServerFavouritesSnapshot = (): ReadonlySet<string> => EMPTY;

/** What the favourites tab needs to show a catalogue toy (sample toys are looked up by id). */
export type FavouriteItem = { id: string; name: string; href: string; image: string | null; pricePaise: number };

const ITEMS_KEY = "graphene:favourite-items:v1";
const EMPTY_ITEMS: ReadonlyMap<string, FavouriteItem> = new Map();
let itemsCache: { raw: string | null; items: ReadonlyMap<string, FavouriteItem> } | null = null;

function parseItems(raw: string | null): ReadonlyMap<string, FavouriteItem> {
  if (!raw) return EMPTY_ITEMS;
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return EMPTY_ITEMS;
    const map = new Map<string, FavouriteItem>();
    for (const v of list.slice(0, MAX) as Record<string, unknown>[]) {
      if (
        v && typeof v.id === "string" && typeof v.name === "string" && typeof v.href === "string" &&
        /^\/[^/]/.test(v.href) && Number.isInteger(v.pricePaise)
      ) {
        map.set(v.id, {
          id: v.id,
          name: v.name.slice(0, 200),
          href: v.href,
          pricePaise: v.pricePaise as number,
          image: typeof v.image === "string" && /^(\/[^/]|https:\/\/)/.test(v.image) ? v.image : null,
        });
      }
    }
    return map;
  } catch {
    return EMPTY_ITEMS;
  }
}

export function getFavouriteItemsSnapshot(): ReadonlyMap<string, FavouriteItem> {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(ITEMS_KEY);
  } catch {
    return itemsCache?.items ?? EMPTY_ITEMS;
  }
  if (itemsCache && itemsCache.raw === raw) return itemsCache.items;
  itemsCache = { raw, items: parseItems(raw) };
  return itemsCache.items;
}
export const getServerFavouriteItemsSnapshot = (): ReadonlyMap<string, FavouriteItem> => EMPTY_ITEMS;

function writeItems(items: Map<string, FavouriteItem>) {
  const raw = items.size ? JSON.stringify([...items.values()].slice(-MAX)) : null;
  itemsCache = { raw, items };
  try {
    if (raw) window.localStorage.setItem(ITEMS_KEY, raw);
    else window.localStorage.removeItem(ITEMS_KEY);
  } catch {
    // storage blocked: keep the in-memory copy
  }
}

/** Adds or removes an id; returns whether it's saved afterwards. `item` is kept for catalogue toys. */
export function toggleFavourite(id: string, item?: FavouriteItem): boolean {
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
  const items = new Map(getFavouriteItemsSnapshot());
  if (saved && item) items.set(id, item);
  else if (!saved) items.delete(id);
  writeItems(items);
  for (const listener of listeners) listener();
  return saved;
}
