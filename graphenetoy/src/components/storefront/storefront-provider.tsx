"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { bagItemForProduct } from "@/app/(store)/bag-actions";

import type { AgeGroup } from "@/modules/catalog/constants";
import { toyFitsAgeGroup, type StorefrontToy } from "@/modules/catalog/storefront-types";

import { getBagSnapshot, getServerBagSnapshot, subscribeBag, updateBag, type BagItem } from "./bag-store";
import { FavouritesDrawer } from "./favourites-drawer";
import { useStorefrontData } from "./storefront-data";
import {
  getFavouriteItemsSnapshot,
  getServerFavouriteItemsSnapshot,
  type FavouriteItem,
  getFavouritesSnapshot,
  getServerFavouritesSnapshot,
  subscribeFavourites,
  toggleFavourite,
} from "./favourites-store";

// Landing-page UI state: filters, search, wishlist, bag drawer and toast.
// The bag here is a browser-only preview, saved in localStorage (bag-store.ts). The real cart is server-side (RFC §6.3) and
// lands with the cart module; prices and totals will then come from the server.

export type AgeFilter = AgeGroup | "all";
/** A category slug, or "all". */
export type CategoryFilter = string;
export type { BagItem };
export type BagLine = { toy: BagItem; qty: number };

type StorefrontContextValue = {
  toys: StorefrontToy[];
  age: AgeFilter;
  category: CategoryFilter;
  query: string;
  wishlistOnly: boolean;
  surpriseId: string | null;
  wishlist: ReadonlySet<string>;
  /** Details of saved toys by product id. */
  favouriteItems: ReadonlyMap<string, FavouriteItem>;
  favouritesOpen: boolean;
  openFavourites: () => void;
  closeFavourites: () => void;
  bag: BagLine[];
  /** False until the saved bag has been read in the browser (always false on the server). */
  bagReady: boolean;
  bagCount: number;
  bagOpen: boolean;
  bagBump: number;
  toast: { id: number; message: string } | null;
  filteredToys: StorefrontToy[];
  filterKey: string;
  filterByAge: (age: AgeFilter) => void;
  filterByCategory: (category: CategoryFilter) => void;
  setQuery: (query: string) => void;
  toggleWishlistFilter: () => void;
  toggleWishlist: (id: string, item?: FavouriteItem) => void;
  resetFilters: () => void;
  pickSurpriseToy: () => void;
  /** Adds a landing-page toy (its id is the catalogue slug) as its real catalogue variant. */
  addToBag: (id: string, options?: { quantity?: number; openBag?: boolean; silent?: boolean }) => Promise<boolean>;
  /** Adds a catalogue item (keyed by variant id) that isn't a landing-page toy. */
  /** Adds `quantity` (default 1) of a catalogue item, keyed by variant id. */
  addItemToBag: (item: BagItem, options?: { openBag?: boolean; quantity?: number; silent?: boolean }) => void;
  /** Short message in the corner toast. */
  showToast: (message: string) => void;
  /** Refreshes a catalogue item's details (price, stock cap) without changing its quantity. */
  syncBagItems: (items: BagItem[]) => void;
  changeQty: (id: string, delta: number) => void;
  openBag: () => void;
  closeBag: () => void;
};

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

export function useStorefront(): StorefrontContextValue {
  const value = use(StorefrontContext);
  if (!value) throw new Error("useStorefront must be used inside <StorefrontProvider>");
  return value;
}

function scrollToFeatured() {
  document.getElementById("featured-toys")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { toys } = useStorefrontData();
  const [age, setAge] = useState<AgeFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [surpriseId, setSurpriseId] = useState<string | null>(null);
  const wishlist = useSyncExternalStore(subscribeFavourites, getFavouritesSnapshot, getServerFavouritesSnapshot);
  const favouriteItems = useSyncExternalStore(
    subscribeFavourites,
    getFavouriteItemsSnapshot,
    getServerFavouriteItemsSnapshot,
  );
  const [favouritesOpen, setFavouritesOpen] = useState(false);
  const bagState = useSyncExternalStore(subscribeBag, getBagSnapshot, getServerBagSnapshot);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagBump, setBagBump] = useState(0);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const needle = query.trim().toLowerCase();
  const filteredToys = toys.filter((toy) => {
    if (age !== "all" && !toyFitsAgeGroup(toy, age)) return false;
    if (category !== "all" && toy.categorySlug !== category) return false;
    if (wishlistOnly && !wishlist.has(toy.id)) return false;
    if (
      needle &&
      !`${toy.name} ${toy.category} ${toy.description}`.toLowerCase().includes(needle)
    ) {
      return false;
    }
    return true;
  });
  // Changes whenever the visible set changes, so the grid can replay its pop-in animation.
  const filterKey = [age, category, wishlistOnly, needle, surpriseId].join("|");

  const bag: BagLine[] = [];
  for (const [id, qty] of bagState.qty) {
    const toy = toys.find((t) => t.id === id) ?? bagState.items.get(id);
    if (toy) bag.push({ toy, qty });
  }
  const bagCount = bag.reduce((sum, line) => sum + line.qty, 0);

  function showToast(message: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }

  function filterByAge(next: AgeFilter) {
    setAge(next);
    scrollToFeatured();
  }

  function filterByCategory(next: CategoryFilter) {
    setCategory(next);
    scrollToFeatured();
  }

  function resetFilters() {
    setAge("all");
    setCategory("all");
    setWishlistOnly(false);
    setSurpriseId(null);
    setQuery("");
  }

  function pickSurpriseToy() {
    resetFilters();
    if (toys.length === 0) return;
    const pick = toys[Math.floor(Math.random() * toys.length)];
    setSurpriseId(pick.id);
    showToast(`Surprise pick: ${pick.name}!`);
    scrollToFeatured();
  }

  function toggleWishlist(id: string, item?: FavouriteItem) {
    toggleFavourite(id, item);
  }


  function changeQty(id: string, delta: number) {
    updateBag(({ qty, items }) => {
      const next = new Map(qty);
      const max = items.get(id)?.maxQty ?? Infinity;
      const value = Math.min((next.get(id) ?? 0) + delta, max);
      if (value <= 0) next.delete(id);
      else next.set(id, value);
      return { qty: next, items };
    });
  }

  // A landing-page toy's id is its catalogue product slug. Adding one puts the real
  // catalogue variant in the bag (live price, stock cap), so checkout can sell it.
  // `quantity` is capped by the item's maxQty (stock, MAX_LINE_QTY). Returns true when added.
  async function addToBag(
    id: string,
    options: { quantity?: number; openBag?: boolean; silent?: boolean } = {},
  ): Promise<boolean> {
    const result = await bagItemForProduct(id);
    if (!result.ok) {
      showToast(result.message);
      return false;
    }
    if (result.kind === "options") {
      router.push(result.href);
      return false;
    }
    if (result.kind === "sold_out") {
      const toy = toys.find((t) => t.id === id);
      showToast(`${toy?.name ?? "That toy"} is sold out right now`);
      return false;
    }
    addItemToBag(result.item, options);
    return true;
  }

  function addItemToBag(
    item: BagItem,
    { openBag = true, quantity = 1, silent = false }: { openBag?: boolean; quantity?: number; silent?: boolean } = {},
  ) {
    updateBag(({ qty, items }) => {
      const nextQty = new Map(qty);
      const value = Math.min((nextQty.get(item.id) ?? 0) + quantity, item.maxQty ?? Infinity);
      if (value > 0) nextQty.set(item.id, value);
      return { qty: nextQty, items: new Map(items).set(item.id, item) };
    });
    setBagBump((n) => n + 1);
    if (!silent) showToast(`Added ${item.name} to your bag`);
    if (openBag) setBagOpen(true);
  }

  function syncBagItems(updates: BagItem[]) {
    updateBag(({ qty, items }) => {
      const nextItems = new Map(items);
      for (const item of updates) if (qty.has(item.id)) nextItems.set(item.id, item);
      return { qty, items: nextItems };
    });
  }

  const value: StorefrontContextValue = {
    toys,
    age,
    category,
    query,
    wishlistOnly,
    surpriseId,
    wishlist,
    favouriteItems,
    favouritesOpen,
    openFavourites: () => setFavouritesOpen(true),
    closeFavourites: () => setFavouritesOpen(false),
    bag,
    bagReady: bagState.ready,
    bagCount,
    bagOpen,
    bagBump,
    toast,
    filteredToys,
    filterKey,
    filterByAge,
    filterByCategory,
    setQuery,
    toggleWishlistFilter: () => setWishlistOnly((on) => !on),
    toggleWishlist,
    resetFilters,
    pickSurpriseToy,
    addToBag,
    addItemToBag,
    showToast,
    syncBagItems,
    changeQty,
    openBag: () => setBagOpen(true),
    closeBag: () => setBagOpen(false),
  };

  return (
    <StorefrontContext value={value}>
      {children}
      <FavouritesDrawer />
    </StorefrontContext>
  );
}
