"use client";

import { Heart, ScanSearch, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

import { BrandLogo } from "./brand-logo";
import { useStorefront } from "./storefront-provider";

const navLinkClass =
  "group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 font-body text-label-lg font-bold text-light-on-surface transition-[background-color,color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-light-surface-container-lowest hover:text-light-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary";

const iconButtonClass =
  "group/icon inline-flex size-10 items-center justify-center rounded-xl bg-light-surface-container-lowest text-light-on-surface-variant shadow-sm ring-1 ring-black/5 transition-[background-color,color,translate,box-shadow,scale] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary";

export function AnnouncementBar({ showKidTested = true }: { showKidTested?: boolean }) {
  return (
    <div className="bg-light-primary px-4 py-2 text-center text-light-on-primary">
      <p className="font-body text-label-sm">
        Free shipping over ₹999 · {showKidTested ? "Kid-tested, parent-approved · " : ""}Gift-ready boxes
      </p>
    </div>
  );
}

export function SiteHeader() {
  const { query, setQuery, toggleWishlistFilter, wishlist, wishlistOnly, bagCount, bagBump, openBag } =
    useStorefront();
  const searchRef = useRef<HTMLInputElement>(null);

  // "/" jumps to search from anywhere on the page (unless already typing).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-light-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-5 px-gutter-md py-4 lg:px-page-margin">
        <Link
          href="/#top"
          className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          <BrandLogo preload />
          <span className="font-headline text-title-lg tracking-tight text-light-on-surface">Graphene Toys</span>
        </Link>

        <nav aria-label="Primary" className="hidden shrink-0 items-center gap-2 lg:flex">
          <Link href="/#shop-by-age" className={navLinkClass}>
            <NavBuddy kind="chick" />
            Ages
          </Link>
          <Link href="/#toy-categories" className={navLinkClass}>
            <NavBuddy kind="block" />
            Categories
          </Link>
          <Link href="/#bestsellers" className={navLinkClass}>
            <NavBuddy kind="star" />
            Bestsellers
          </Link>
          <Link href="/#gift-promise" className={navLinkClass}>
            <NavBuddy kind="gift" />
            Gifts
          </Link>
        </nav>

        <div className="flex flex-1 items-center justify-end gap-3 lg:flex-initial">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              document.getElementById("featured-toys")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="group/search hidden w-full max-w-xs items-center gap-2 rounded-full bg-light-surface-container-low py-1.5 pr-2 pl-1.5 shadow-sm transition-[background-color,box-shadow] duration-200 ease-out focus-within:bg-light-surface-container-lowest focus-within:shadow-ambient focus-within:ring-2 focus-within:ring-light-primary sm:flex"
          >
            <button
              type="submit"
              aria-label="Submit search"
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-950 shadow-sm transition-transform duration-200 ease-out group-focus-within/search:-rotate-12 group-focus-within/search:bg-light-primary group-focus-within/search:text-light-on-primary hover:scale-110 active:scale-90"
            >
              <ScanSearch className="size-[18px]" aria-hidden="true" />
            </button>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search toys, ages, or brands"
              aria-keyshortcuts="/"
              placeholder="Search robots, blocks, plush..."
              className="w-full border-none bg-transparent p-0 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-outline"
            />
            <kbd
              aria-hidden="true"
              className="rounded-sm bg-light-surface-container px-1.5 py-0.5 font-mono text-[11px] text-light-on-surface-variant transition-opacity duration-150 group-focus-within/search:opacity-0"
            >
              /
            </kbd>
          </form>

          {/* One tidy tray for the account actions, like the Ages/Gifts buddies' toy box. */}
          <div className="flex items-center gap-2 rounded-2xl bg-light-surface-container-low p-1.5 shadow-sm">
            <button
              type="button"
              aria-label={wishlistOnly ? "Show all toys" : "Show saved toys"}
              aria-pressed={wishlistOnly}
              onClick={toggleWishlistFilter}
              className={cn(
                iconButtonClass,
                "relative hover:text-light-secondary",
                wishlistOnly && "bg-rose-100 text-light-secondary ring-rose-200",
              )}
            >
              <Heart
                key={String(wishlistOnly)}
                className={cn(
                  "size-5 transition-transform duration-200 ease-out group-hover/icon:scale-110",
                  wishlistOnly && "animate-cart-bump fill-current",
                )}
                aria-hidden="true"
              />
              {wishlist.size > 0 && (
                <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] animate-pop-in items-center justify-center rounded-full bg-light-secondary px-1 font-mono text-[11px] text-light-on-secondary tabular-nums ring-2 ring-light-surface-container-lowest">
                  {wishlist.size}
                </span>
              )}
            </button>

            <Link
              href="/account"
              aria-label="My account"
              className={cn(iconButtonClass, "hidden hover:text-light-primary sm:inline-flex")}
            >
              <UserRound
                className="size-5 transition-transform duration-200 ease-out group-hover/icon:-translate-y-0.5"
                aria-hidden="true"
              />
            </Link>

            <button
              type="button"
              onClick={openBag}
              aria-label={`Open bag, ${bagCount} ${bagCount === 1 ? "item" : "items"}`}
              className={cn(iconButtonClass, "relative bg-light-primary text-light-on-primary ring-0 shadow-sky-700/25 hover:bg-light-primary-container hover:text-light-on-primary")}
            >
              <ShoppingBag
                className="size-5 transition-transform duration-200 ease-out group-hover/icon:-rotate-12"
                aria-hidden="true"
              />
              <span
                key={bagBump}
                className={cn(
                  "absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-amber-300 px-1 font-mono text-[11px] text-amber-950 tabular-nums ring-2 ring-light-surface-container-lowest",
                  bagBump > 0 && "animate-cart-bump",
                )}
              >
                {bagCount}
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

// Tiny cartoon buddies for the nav links. Decorative: the link text carries the meaning.
function NavBuddy({ kind }: { kind: "chick" | "block" | "star" | "gift" }) {
  const eyes = (y: number) => (
    <>
      <circle cx="9.5" cy={y} r="1.3" fill="#2b2f36" />
      <circle cx="14.5" cy={y} r="1.3" fill="#2b2f36" />
    </>
  );
  const smile = (y: number) => <path d={`M10.5 ${y} q1.5 1.5 3 0`} stroke="#2b2f36" strokeWidth="1.1" fill="none" strokeLinecap="round" />;

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 shrink-0 transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:-rotate-12"
    >
      {kind === "chick" ? (
        <>
          <path d="M12 3 q1 -2 2 0" stroke="#f59e0b" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <circle cx="12" cy="13" r="9" fill="#fcd34d" />
          {eyes(11.5)}
          <path d="M10.5 14 l1.5 1.6 l1.5 -1.6 z" fill="#f97316" />
          <circle cx="7" cy="15" r="1.3" fill="#fb7185" opacity="0.6" />
          <circle cx="17" cy="15" r="1.3" fill="#fb7185" opacity="0.6" />
        </>
      ) : null}
      {kind === "block" ? (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3.5" fill="#60a5fa" />
          <rect x="6" y="2.5" width="4" height="3" rx="1" fill="#3b82f6" />
          <rect x="14" y="2.5" width="4" height="3" rx="1" fill="#3b82f6" />
          {eyes(12)}
          {smile(15)}
        </>
      ) : null}
      {kind === "star" ? (
        <>
          <path
            d="M12 2 l2.9 6.1 l6.6 0.8 l-4.9 4.5 l1.3 6.6 l-5.9 -3.3 l-5.9 3.3 l1.3 -6.6 l-4.9 -4.5 l6.6 -0.8 z"
            fill="#fbbf24"
            stroke="#f59e0b"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {eyes(11.5)}
          {smile(13.8)}
        </>
      ) : null}
      {kind === "gift" ? (
        <>
          <rect x="3.5" y="8" width="17" height="13" rx="3" fill="#f43f5e" />
          <rect x="10.5" y="8" width="3" height="13" fill="#fde68a" />
          <path d="M12 8 q-5 -6 -6 -1 q1 2 6 1 q5 1 6 -1 q-1 -5 -6 1" fill="#fde68a" />
          <circle cx="7.8" cy="13.5" r="1.3" fill="#2b2f36" />
          <circle cx="16.2" cy="13.5" r="1.3" fill="#2b2f36" />
          <path d="M7 17 q1 1.2 2 0 M15 17 q1 1.2 2 0" stroke="#2b2f36" strokeWidth="1" fill="none" strokeLinecap="round" />
        </>
      ) : null}
    </svg>
  );
}
