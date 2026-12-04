"use client";

import { createContext, use, useRef, useState, type ReactNode } from "react";

import {
  SAMPLE_TOYS,
  type AgeGroup,
  type Category,
  type SampleToy,
} from "@/modules/catalog/sample-toys";

// Landing-page UI state: filters, search, wishlist, bag drawer and toast.
// The bag here is a browser-only preview. The real cart is server-side (RFC §6.3) and
// lands with the cart module; prices and totals will then come from the server.

export type AgeFilter = AgeGroup | "all";
export type CategoryFilter = Category | "all";
export type BagLine = { toy: SampleToy; qty: number };

type StorefrontContextValue = {
  toys: SampleToy[];
  age: AgeFilter;
  category: CategoryFilter;
  query: string;
  wishlistOnly: boolean;
  surpriseId: string | null;
  wishlist: ReadonlySet<string>;
  bag: BagLine[];
  bagCount: number;
  bagOpen: boolean;
  bagBump: number;
  toast: { id: number; message: string } | null;
  filteredToys: SampleToy[];
  filterKey: string;
  filterByAge: (age: AgeFilter) => void;
  filterByCategory: (category: CategoryFilter) => void;
  setQuery: (query: string) => void;
  toggleWishlistFilter: () => void;
  toggleWishlist: (id: string) => void;
  resetFilters: () => void;
  pickSurpriseToy: () => void;
  addToBag: (id: string) => void;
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
  const toys = SAMPLE_TOYS;
  const [age, setAge] = useState<AgeFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [surpriseId, setSurpriseId] = useState<string | null>(null);
  const [wishlist, setWishlist] = useState<ReadonlySet<string>>(() => new Set());
  const [bagQty, setBagQty] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [bagOpen, setBagOpen] = useState(false);
  const [bagBump, setBagBump] = useState(0);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const needle = query.trim().toLowerCase();
  const filteredToys = toys.filter((toy) => {
    if (age !== "all" && toy.ageGroup !== age) return false;
    if (category !== "all" && toy.category !== category) return false;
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
  for (const [id, qty] of bagQty) {
    const toy = toys.find((t) => t.id === id);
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
    const pick = toys[Math.floor(Math.random() * toys.length)];
    setSurpriseId(pick.id);
    showToast(`Surprise pick: ${pick.name}!`);
    scrollToFeatured();
  }

  function toggleWishlist(id: string) {
    setWishlist((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function changeQty(id: string, delta: number) {
    setBagQty((current) => {
      const next = new Map(current);
      const qty = (next.get(id) ?? 0) + delta;
      if (qty <= 0) next.delete(id);
      else next.set(id, qty);
      return next;
    });
  }

  function addToBag(id: string) {
    changeQty(id, 1);
    setBagBump((n) => n + 1);
    const toy = toys.find((t) => t.id === id);
    if (toy) showToast(`Added ${toy.name} to your bag`);
    setBagOpen(true);
  }

  const value: StorefrontContextValue = {
    toys,
    age,
    category,
    query,
    wishlistOnly,
    surpriseId,
    wishlist,
    bag,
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
    changeQty,
    openBag: () => setBagOpen(true),
    closeBag: () => setBagOpen(false),
  };

  return <StorefrontContext value={value}>{children}</StorefrontContext>;
}
