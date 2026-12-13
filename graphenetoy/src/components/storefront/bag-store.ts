"use client";

import { MAX_LINE_QTY } from "@/modules/catalog/constants";
import type { SampleToy } from "@/modules/catalog/sample-toys";

// Browser-only bag preview, kept in localStorage so it survives page navigation and
// syncs across tabs. Read with useSyncExternalStore: the server snapshot is an empty,
// not-ready bag, so server HTML and the first client render match.
// Prices stored here are for display only; checkout re-reads them from the server
// (RFC §4.3). The server-side cart (RFC §6.3) replaces this later.

/** What the bag needs to show a line: a sample toy, or a catalogue variant from /shop. */
export type BagItem = Pick<SampleToy, "id" | "name" | "pricePaise" | "imagePosition"> & {
  image: string | null;
  /** Most the shopper can take (live stock, capped); quantity can't go above it. */
  maxQty?: number;
};

export type BagState = {
  /** False until the browser copy has been read. */
  ready: boolean;
  qty: ReadonlyMap<string, number>;
  /** Catalogue items by variant id. Sample toys are looked up from SAMPLE_TOYS instead. */
  items: ReadonlyMap<string, BagItem>;
};

const STORAGE_KEY = "graphene:bag:v1";
const MAX_QTY = MAX_LINE_QTY;
const SERVER_STATE: BagState = { ready: false, qty: new Map(), items: new Map() };
const EMPTY_STATE: BagState = { ready: true, qty: new Map(), items: new Map() };

type StoredLine = { id: string; qty: number; item?: BagItem };

let cached: { raw: string | null; state: BagState } | null = null;
const listeners = new Set<() => void>();

function parseItem(value: unknown): BagItem | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== "string" || typeof v.name !== "string" || !Number.isInteger(v.pricePaise)) return undefined;
  return {
    id: v.id,
    name: v.name,
    pricePaise: v.pricePaise as number,
    image: typeof v.image === "string" && /^(\/[^/]|https:\/\/)/.test(v.image) ? v.image : null,
    imagePosition: typeof v.imagePosition === "string" ? v.imagePosition : undefined,
    maxQty: Number.isInteger(v.maxQty) ? (v.maxQty as number) : undefined,
  };
}

function parse(raw: string | null): BagState {
  if (!raw) return EMPTY_STATE;
  try {
    const lines: unknown = JSON.parse(raw);
    if (!Array.isArray(lines)) return EMPTY_STATE;
    const qty = new Map<string, number>();
    const items = new Map<string, BagItem>();
    for (const line of lines.slice(0, 50) as StoredLine[]) {
      if (!line || typeof line.id !== "string" || !Number.isInteger(line.qty) || line.qty < 1) continue;
      qty.set(line.id, Math.min(line.qty, MAX_QTY));
      const item = parseItem(line.item);
      if (item && item.id === line.id) items.set(line.id, item);
    }
    return { ready: true, qty, items };
  } catch {
    return EMPTY_STATE;
  }
}

function read(): BagState {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage blocked (private mode, settings): keep the bag in memory only.
    return cached?.state ?? EMPTY_STATE;
  }
  if (!cached || cached.raw !== raw) cached = { raw, state: parse(raw) };
  return cached.state;
}

function notify() {
  for (const listener of listeners) listener();
}

export function subscribeBag(listener: () => void): () => void {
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

export const getBagSnapshot = (): BagState => read();
export const getServerBagSnapshot = (): BagState => SERVER_STATE;

/** Applies `change` to the current bag and saves it. */
export function updateBag(change: (state: BagState) => Pick<BagState, "qty" | "items">) {
  const next = change(read());
  const items = new Map([...next.items].filter(([id]) => next.qty.has(id)));
  const lines: StoredLine[] = [...next.qty].map(([id, qty]) => ({ id, qty, item: items.get(id) }));
  const raw = lines.length ? JSON.stringify(lines) : null;
  cached = { raw, state: { ready: true, qty: next.qty, items } };
  try {
    if (raw) window.localStorage.setItem(STORAGE_KEY, raw);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked or full: the in-memory copy above still works for this page.
  }
  notify();
}
