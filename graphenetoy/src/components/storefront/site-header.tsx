"use client";

import { ChevronDown, ChevronRight, Heart, Menu, ShoppingBag, UserRound, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

import { BrandLogo } from "./brand-logo";
import { MegaMenuPanel, type MegaMenuId } from "./nav-mega-menu";
import { CHRISTMAS_PAGES, ChristmasPageBand, ChristmasPageDecor } from "./christmas/christmas-decor";
import { SearchBox } from "./search-box";
import { useStorefront } from "./storefront-provider";

/** Nav items that open a mega menu on hover (desktop). */
const MEGA_TRIGGERS = [
  { id: "shop", label: "Shop all", kind: "bag", href: "/shop" },
  // Ages and Categories open the landing page's own sections (age chips in Curated toys,
  // "Explore by toy type"), not /shop.
  { id: "ages", label: "Ages", kind: "chick", href: "/#featured-toys" },
  { id: "categories", label: "Categories", kind: "block", href: "/#toy-categories" },
  { id: "bestsellers", label: "Bestsellers", kind: "star", href: "/bestsellers" },
  { id: "gifts", label: "Gifts", kind: "gift", href: "/gifts" },
] as const satisfies readonly { id: MegaMenuId; label: string; kind: string; href: string }[];

/** Matches the `mega-lift` roll-up in nav-mega-menu.tsx. */
const MEGA_CLOSE_MS = 260;
/** Grace period after the pointer leaves the header, so a brief slip doesn't close it. */
const MEGA_LEAVE_MS = 180;

const navLinkClass =
  "sky-ink group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 font-body text-label-lg font-bold text-light-on-surface transition-[background-color,color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-light-surface-container-lowest hover:text-light-primary hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary";

const iconButtonClass =
  "sky-ink group/icon inline-flex size-10 items-center justify-center rounded-xl bg-light-surface-container-lowest text-light-on-surface-variant shadow-sm ring-1 ring-black/5 transition-[background-color,color,translate,box-shadow,scale] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary";

/** Pages with their own nav item. */
type CurrentPage = "shop" | "bestsellers" | "gifts";
/** On these pages their nav item is underlined and opens no hover menu. */
const UNDERLINED_PAGES: readonly CurrentPage[] = ["shop", "bestsellers", "gifts"];

/** Landing page sections that stand in for a nav item: while one is on screen, that item is
 *  underlined and opens no hover menu (the shopper is already looking at it). */
const LANDING_SECTIONS: readonly { id: MegaMenuId; sectionId: string }[] = [
  { id: "ages", sectionId: "featured-toys" },
  { id: "categories", sectionId: "toy-categories" },
];

/**
 * `current` marks the page's nav item: "shop", "bestsellers" and "gifts" underline theirs and turn off its hover menu.
 * On the landing page, Ages / Categories do the same while their section is on screen.
 * Christmas pages (ADR-036) behave the same way over their red band.
 * `transparent` (landing page): no background while at the top, so the hero's sky shows
 * through; frosted again once the page scrolls or a menu opens. Publishes its height as
 * `--site-header-h` so the hero can slide up underneath it.
 */
export function SiteHeader({ current, transparent = false }: { current?: CurrentPage; transparent?: boolean } = {}) {
  const { query, setQuery, wishlist, favouritesOpen, openFavourites, bagCount, bagBump, openBag } =
    useStorefront();
  const searchRef = useRef<HTMLInputElement>(null);
  const onShop = current === "shop";
  const [menuOpen, setMenuOpen] = useState(false);
  // Desktop mega menu: opens on hover (or keyboard focus) of a nav item and covers the page
  // below the header. Stays open while the pointer is anywhere over the header or the panel
  // (the panel is inside <header>), and rolls up shortly after the pointer leaves.
  const [mega, setMega] = useState<MegaMenuId | null>(null);
  const [megaClosing, setMegaClosing] = useState(false);
  const [megaTop, setMegaTop] = useState(0);
  const headerRef = useRef<HTMLElement>(null);
  // Christmas (ADR-036): on every other page the navbar is see-through over a short red sky
  // band, like the landing page over its hero.
  const sky = CHRISTMAS_PAGES && !transparent;
  /** Header sits clear over a backdrop (landing hero or the Christmas band). */
  const clear = transparent || sky;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    if (!clear) return;
    const header = headerRef.current;
    const root = document.documentElement;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(() => {
      if (header) root.style.setProperty("--site-header-h", `${header.offsetHeight}px`);
    });
    if (header) observer.observe(header);
    return () => {
      window.removeEventListener("scroll", onScroll);
      observer.disconnect();
      root.style.removeProperty("--site-header-h");
    };
  }, [clear]);
  // Landing page: which nav item's section (Ages → Curated toys, Categories → toy types) is on
  // screen. A section counts once it crosses the middle band of the viewport.
  const [inSection, setInSection] = useState<MegaMenuId | null>(null);
  useEffect(() => {
    if (!transparent) return;
    const visible = new Set<MegaMenuId>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const item = LANDING_SECTIONS.find((s) => s.sectionId === entry.target.id);
          if (!item) continue;
          if (entry.isIntersecting) visible.add(item.id);
          else visible.delete(item.id);
        }
        setInSection(LANDING_SECTIONS.find((s) => visible.has(s.id))?.id ?? null);
      },
      { rootMargin: "-35% 0px -35% 0px" },
    );
    for (const { sectionId } of LANDING_SECTIONS) {
      const el = document.getElementById(sectionId);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [transparent]);
  /** Landing page with no menu open: clear at the top, frosted glass once scrolled. */
  const see = clear && !mega && !menuOpen;
  /** Icon buttons with no fill while the header is see-through. */
  const clearIcon = see && "bg-transparent shadow-none ring-0 hover:bg-white/40";
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearMegaTimers() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
  }

  function openMega(id: MegaMenuId) {
    clearMegaTimers();
    setMegaTop(headerRef.current?.getBoundingClientRect().bottom ?? 0);
    setMegaClosing(false);
    setMega(id);
  }

  /** Rolls the panel up, then unmounts it. `instant` skips the roll-up (e.g. on navigation). */
  function closeMega(instant = false) {
    clearMegaTimers();
    if (instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMega(null);
      setMegaClosing(false);
      return;
    }
    setMegaClosing(true);
    closeTimer.current = setTimeout(() => {
      setMega(null);
      setMegaClosing(false);
    }, MEGA_CLOSE_MS);
  }

  // Close on Escape; keep the panel's height right while it's open.
  useEffect(() => {
    if (!mega || megaClosing) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMega();
    };
    const measure = () => setMegaTop(headerRef.current?.getBoundingClientRect().bottom ?? 0);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
    // closeMega only touches refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mega, megaClosing]);

  useEffect(() => clearMegaTimers, []);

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
    <>
      <header
        ref={headerRef}
        onPointerEnter={() => {
          if (leaveTimer.current) clearTimeout(leaveTimer.current);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "mouse" || !mega || megaClosing) return;
          leaveTimer.current = setTimeout(() => closeMega(), MEGA_LEAVE_MS);
        }}
        onBlur={(event) => {
          // Keyboard: close once focus moves out of the header and panel.
          if (mega && !event.currentTarget.contains(event.relatedTarget as Node | null)) closeMega(true);
        }}
        data-sky-clear={see && !scrolled ? "" : undefined}
        data-xmas-sky={sky ? "" : undefined}
        className={cn(
          "sticky top-0 z-30 transition-[background-color,backdrop-filter,box-shadow] duration-300",
          see ? "bg-transparent" : "bg-light-surface/95 shadow-sm backdrop-blur-sm",
        )}
      >
        {/* Landing page, scrolled: frosted glass that fades out below the bar instead of
            ending in a hard edge (the blur layer reaches past the header and is masked). */}
        {clear && (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-x-0 top-0 -bottom-10 -z-10 bg-linear-to-b from-white/45 via-white/25 to-transparent backdrop-blur-md backdrop-saturate-150 transition-opacity duration-300 [mask-image:linear-gradient(to_bottom,black_50%,transparent)]",
              see && scrolled ? "opacity-100" : "opacity-0",
            )}
          />
        )}
        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-5 px-gutter-md py-4 lg:px-page-margin">
          {/* Below 1360px: menu button on the left, logo centred. */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className={cn(iconButtonClass, "hover:text-light-primary min-[1360px]:hidden", clearIcon)}
          >
            <Menu className="size-5 transition-transform duration-200 ease-out group-hover/icon:scale-110" aria-hidden="true" />
          </button>

          <Link
            href="/#top"
            className="group flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary max-[1359px]:absolute max-[1359px]:left-1/2 max-[1359px]:-translate-x-1/2"
          >
            <BrandLogo size="lg" preload pop />
            <span className="sky-ink hidden font-headline text-title-lg tracking-tight text-light-on-surface sm:inline">
              Graphene Toys
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden shrink-0 items-center gap-2 min-[1360px]:flex">
            {MEGA_TRIGGERS.map((item) => {
              const open = mega === item.id && !megaClosing;
              // Already on this item's page: underline it, no hover menu or hover effect.
              const here =
                (current === item.id && UNDERLINED_PAGES.includes(item.id as CurrentPage)) || inSection === item.id;
              if (here) {
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current="page"
                    onPointerEnter={() => mega && !megaClosing && closeMega()}
                    onFocus={() => mega && !megaClosing && closeMega()}
                    className="sky-ink inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 font-body text-label-lg font-bold text-light-primary underline decoration-2 underline-offset-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    <NavBuddy kind={item.kind} />
                    {item.label}
                  </Link>
                );
              }
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  // Hover opens the menu; a click still follows the link.
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") openMega(item.id);
                  }}
                  onFocus={() => openMega(item.id)}
                  onClick={() => closeMega(true)}
                  aria-expanded={open}
                  aria-controls={open ? `mega-${item.id}` : undefined}
                  aria-current={item.id === "shop" && onShop ? "page" : undefined}
                  className={cn(
                    navLinkClass,
                    ((item.id === "shop" && onShop) || open) &&
                      "bg-light-surface-container-lowest text-light-primary shadow-sm",
                  )}
                >
                  <NavBuddy kind={item.kind} />
                  {item.label}
                  <ChevronDown
                    className={cn("size-3.5 transition-transform duration-300 ease-out", open && "rotate-180")}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center justify-end gap-3 min-[1360px]:flex-1 min-[1360px]:flex-initial">
            <SearchBox variant="desktop" query={query} setQuery={setQuery} inputRef={searchRef} />

            {/* One tidy tray for the account actions, like the Ages/Gifts buddies' toy box. */}
            <div
              className={cn(
                "flex items-center gap-3 rounded-2xl px-3 py-2 transition-[background-color,box-shadow] duration-300 sm:gap-4 sm:px-4",
                see ? "bg-transparent" : "bg-light-surface-container-low shadow-sm",
              )}
            >
              <button
                type="button"
                aria-label={`Open favourites, ${wishlist.size} saved`}
                aria-haspopup="dialog"
                onClick={openFavourites}
                className={cn(
                  iconButtonClass,
                  "relative hover:text-light-secondary",
                  clearIcon,
                  favouritesOpen && "bg-rose-100 text-light-secondary ring-rose-200",
                )}
              >
                <Heart
                  key={String(favouritesOpen)}
                  className={cn(
                    "size-5 transition-transform duration-200 ease-out group-hover/icon:scale-110",
                    favouritesOpen && "animate-cart-bump fill-current",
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
                className={cn(iconButtonClass, "hidden hover:text-light-primary min-[1360px]:inline-flex", clearIcon)}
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
                className={cn(
                  iconButtonClass,
                  "relative bg-light-primary text-light-on-primary ring-0 shadow-sky-700/25 hover:bg-light-primary-container hover:text-light-on-primary",
                  see && "bg-transparent text-light-on-surface-variant shadow-none hover:bg-white/40 hover:text-light-primary",
                )}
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

        {/* Desktop mega menu, drops down from the header's bottom edge. Hidden once the page has
            scrolled onto that menu's own landing section. */}
        {mega && mega !== inSection && (
          <div className="hidden min-[1360px]:block">
            <MegaMenuPanel
              id={mega}
              closing={megaClosing}
              top={megaTop}
              onNavigate={() => closeMega(true)}
              onEmptyHover={() => !megaClosing && closeMega()}
            />
          </div>
        )}

        {/* Portalled to <body>: the header's backdrop blur would otherwise clip a fixed overlay. */}
        {menuOpen &&
          createPortal(
            <MobileMenu
              onClose={() => setMenuOpen(false)}
              onShop={onShop}
              current={current}
              query={query}
              setQuery={setQuery}
              savedCount={wishlist.size}
              onSaved={openFavourites}
            />,
            document.body,
          )}
      </header>
      {/* Christmas (ADR-036): every page but the landing page gets a short red sky under the
          see-through navbar, snow and a tree. */}
      {sky && (
        <>
          <ChristmasPageBand />
          <ChristmasPageDecor />
        </>
      )}
    </>
  );
}

const MENU_LINKS = [
  { href: "/shop", label: "Shop all", kind: "bag" },
  { href: "/#featured-toys", label: "Ages", kind: "chick" },
  { href: "/#toy-categories", label: "Categories", kind: "block" },
  { href: "/bestsellers", label: "Bestsellers", kind: "star" },
  { href: "/gifts", label: "Gifts", kind: "gift" },
] as const;

// Slide-in menu for phones and tablets: everything in the desktop navbar, plus search,
// account and saved toys.
function MobileMenu({
  onClose,
  onShop,
  current,
  query,
  setQuery,
  savedCount,
  onSaved,
}: {
  onClose: () => void;
  onShop: boolean;
  current?: CurrentPage;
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
    <div className="fixed inset-0 z-50 min-[1360px]:hidden">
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

        <SearchBox variant="mobile" query={query} setQuery={setQuery} onNavigate={onClose} />

        <nav aria-label="Menu">
          <ul className="flex flex-col gap-1">
            {MENU_LINKS.map((link, i) => {
              const here =
                (link.label === "Shop all" && onShop) ||
                (link.href === "/bestsellers" && current === "bestsellers") ||
                (link.href === "/gifts" && current === "gifts");
              return (
                <li
                  key={link.label}
                  style={{ animationDelay: `${60 + i * 40}ms` }}
                  className="animate-pop-in"
                >
                  <Link
                    href={link.href}
                    onClick={onClose}
                    aria-current={here ? "page" : undefined}
                    className={cn(
                      rowClass,
                      here &&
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
              onClose();
              onSaved();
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
