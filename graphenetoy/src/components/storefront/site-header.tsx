"use client";

import { ChevronRight, Heart, Menu, ScanSearch, ShoppingBag, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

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

/** `current="shop"` highlights the Shop all link on /shop pages. */
export function SiteHeader({ current }: { current?: "shop" } = {}) {
  const { query, setQuery, toggleWishlistFilter, wishlist, wishlistOnly, bagCount, bagBump, openBag } =
    useStorefront();
  const searchRef = useRef<HTMLInputElement>(null);
  const onShop = current === "shop";
  const [menuOpen, setMenuOpen] = useState(false);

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
      <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-5 px-gutter-md py-4 lg:px-page-margin">
        {/* Below lg: menu button on the left, logo centred. */}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          className={cn(iconButtonClass, "hover:text-light-primary lg:hidden")}
        >
          <Menu className="size-5 transition-transform duration-200 ease-out group-hover/icon:scale-110" aria-hidden="true" />
        </button>

        <Link
          href="/#top"
          className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary max-lg:absolute max-lg:left-1/2 max-lg:-translate-x-1/2"
        >
          <BrandLogo preload />
          <span className="hidden font-headline text-title-lg tracking-tight text-light-on-surface sm:inline">
            Graphene Toys
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden shrink-0 items-center gap-2 lg:flex">
          <Link
            href="/shop"
            aria-current={onShop ? "page" : undefined}
            className={cn(navLinkClass, onShop && "bg-light-surface-container-lowest text-light-primary shadow-sm")}
          >
            <NavBuddy kind="bag" />
            Shop all
          </Link>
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

        <div className="flex items-center justify-end gap-3 lg:flex-1 lg:flex-initial">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              document.getElementById("featured-toys")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="group/search hidden w-full max-w-xs items-center gap-2 rounded-full bg-light-surface-container-low py-1.5 pr-2 pl-1.5 shadow-sm transition-[background-color,box-shadow] duration-200 ease-out focus-within:bg-light-surface-container-lowest focus-within:shadow-ambient focus-within:ring-2 focus-within:ring-light-primary lg:flex"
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
              className={cn(iconButtonClass, "hidden hover:text-light-primary lg:inline-flex")}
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

      {/* Portalled to <body>: the header's backdrop blur would otherwise clip a fixed overlay. */}
      {menuOpen &&
        createPortal(
          <MobileMenu
            onClose={() => setMenuOpen(false)}
            onShop={onShop}
            query={query}
            setQuery={setQuery}
            savedCount={wishlist.size}
            onSaved={toggleWishlistFilter}
          />,
          document.body,
        )}
    </header>
  );
}

const MENU_LINKS = [
  { href: "/shop", label: "Shop all", kind: "bag" },
  { href: "/#shop-by-age", label: "Ages", kind: "chick" },
  { href: "/#toy-categories", label: "Categories", kind: "block" },
  { href: "/#bestsellers", label: "Bestsellers", kind: "star" },
  { href: "/#gift-promise", label: "Gifts", kind: "gift" },
] as const;

// Slide-in menu for phones and tablets: everything in the desktop navbar, plus search,
// account and saved toys.
function MobileMenu({
  onClose,
  onShop,
  query,
  setQuery,
  savedCount,
  onSaved,
}: {
  onClose: () => void;
  onShop: boolean;
  query: string;
  setQuery: (query: string) => void;
  savedCount: number;
  onSaved: () => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const rowClass =
    "group flex items-center gap-3 rounded-2xl px-3 py-3 font-body text-label-lg font-bold text-light-on-surface transition-[background-color,translate,color] duration-200 ease-out hover:translate-x-1 hover:bg-light-surface-container-lowest hover:text-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary";

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 animate-in bg-light-on-surface/40 duration-200 fade-in"
      />
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className="absolute inset-y-0 left-0 flex w-[min(20rem,86vw)] animate-in flex-col gap-5 overflow-y-auto bg-light-surface p-5 shadow-ambient duration-300 ease-out slide-in-from-left"
      >
        <div className="flex items-center justify-between">
          <Link
            href="/#top"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-md"
          >
            <BrandLogo size="sm" />
            <span className="font-headline text-title-lg tracking-tight text-light-on-surface">
              Graphene Toys
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            autoFocus
            className={cn(
              iconButtonClass,
              "hover:rotate-90 hover:text-light-primary",
            )}
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            onClose();
            document
              .getElementById("featured-toys")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          className="flex items-center gap-2 rounded-full bg-light-surface-container-low py-1.5 pr-3 pl-1.5 shadow-sm transition-[background-color,box-shadow] duration-200 focus-within:bg-light-surface-container-lowest focus-within:shadow-ambient focus-within:ring-2 focus-within:ring-light-primary"
        >
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-950">
            <ScanSearch className="size-[18px]" aria-hidden="true" />
          </span>
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search toys, ages, or brands"
            placeholder="Search robots, blocks, plush..."
            className="w-full border-none bg-transparent p-0 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-outline"
          />
        </form>

        <nav aria-label="Menu">
          <ul className="flex flex-col gap-1">
            {MENU_LINKS.map((link, i) => {
              const current = link.href === "/shop" && onShop;
              return (
                <li
                  key={link.href}
                  style={{ animationDelay: `${60 + i * 40}ms` }}
                  className="animate-pop-in"
                >
                  <Link
                    href={link.href}
                    onClick={onClose}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      rowClass,
                      current &&
                        "bg-light-surface-container-lowest text-light-primary shadow-sm",
                    )}
                  >
                    <NavBuddy kind={link.kind} />
                    <span className="flex-1">{link.label}</span>
                    <ChevronRight
                      className="size-4 text-light-on-surface-variant opacity-0 transition-[opacity,translate] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-auto flex flex-col gap-1 border-t border-light-outline-variant/60 pt-4">
          <Link href="/account" onClick={onClose} className={rowClass}>
            <UserRound
              className="size-5 text-light-on-surface-variant"
              aria-hidden="true"
            />
            My account
          </Link>
          <button
            type="button"
            onClick={() => {
              onSaved();
              onClose();
              document
                .getElementById("featured-toys")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className={cn(rowClass, "text-left")}
          >
            <Heart className="size-5 text-light-secondary" aria-hidden="true" />
            <span className="flex-1">Saved toys</span>
            {savedCount > 0 && (
              <span className="rounded-full bg-light-secondary px-2 py-0.5 font-mono text-[11px] text-light-on-secondary tabular-nums">
                {savedCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}


// Tiny cartoon buddies for the nav links. Decorative: the link text carries the meaning.
function NavBuddy({ kind }: { kind: "chick" | "block" | "star" | "gift" | "bag" }) {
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
      {kind === "bag" ? (
        <>
          <path d="M8.5 9 V6.5 a3.5 3.5 0 0 1 7 0 V9" stroke="#0e7490" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d="M4.5 8.5 h15 l-1.2 11 a2 2 0 0 1 -2 1.8 h-8.6 a2 2 0 0 1 -2 -1.8 z" fill="#22d3ee" />
          <path d="M4.5 8.5 h15 l-0.2 2 h-14.6 z" fill="#06b6d4" />
          {eyes(14)}
          {smile(16.4)}
          <circle cx="7.6" cy="16.5" r="1.2" fill="#fb7185" opacity="0.6" />
          <circle cx="16.4" cy="16.5" r="1.2" fill="#fb7185" opacity="0.6" />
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
