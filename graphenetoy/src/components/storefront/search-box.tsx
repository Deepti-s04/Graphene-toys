"use client";

import { ArrowRight, Loader2, ScanSearch, Shapes } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type RefObject } from "react";

import { searchSuggestions } from "@/app/(store)/search-actions";
import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { SearchSuggestions } from "@/modules/catalog/types";

/**
 * Header search (ADR-032). Suggests matching types (categories) and toys while typing, with
 * fuzzy matching on names and types ("robt" → Robot). Enter opens /shop?q= with the same
 * search; arrow keys move through the suggestions. Keeps the shared storefront `query` so the
 * landing grid still filters live as before.
 */

/** Wait this long after the last keystroke before asking the server. */
const DEBOUNCE_MS = 180;
/** Shorter searches show no suggestions (Enter still searches). */
const MIN_CHARS = 2;

type Option = { key: string; href: string };

export function SearchBox({
  variant,
  query,
  setQuery,
  inputRef,
  onNavigate,
}: {
  variant: "desktop" | "mobile";
  query: string;
  setQuery: (query: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** Called after the shopper picks a suggestion or submits (the mobile menu closes). */
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const listId = useId();
  const boxRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ q: string; data: SearchSuggestions } | null>(null);
  const requestId = useRef(0);

  const trimmed = query.trim();
  const ready = trimmed.length >= MIN_CHARS;

  // Debounced fetch; a newer keystroke makes any older answer stale.
  useEffect(() => {
    if (!ready) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      const data = await searchSuggestions(trimmed);
      if (id !== requestId.current) return;
      setResult({ q: trimmed, data });
      setLoading(false);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [trimmed, ready]);

  // Close when a click lands outside the box.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const data = ready && result ? result.data : null;
  const seeAllHref = `/shop?q=${encodeURIComponent(trimmed)}`;
  const options: Option[] = data
    ? [
        ...data.types.map((type) => ({ key: `type-${type.slug}`, href: `/shop?category=${encodeURIComponent(type.slug)}` })),
        ...data.products.map((product) => ({ key: `toy-${product.slug}`, href: `/shop/${encodeURIComponent(product.slug)}` })),
        { key: "all", href: seeAllHref },
      ]
    : [];
  const showPanel = open && ready && (data !== null || loading);
  const activeOption = active >= 0 && active < options.length ? options[active] : null;
  const optionId = (key: string) => `${listId}-${key}`;

  const go = (href: string) => {
    setOpen(false);
    setActive(-1);
    inputRef?.current?.blur();
    onNavigate?.();
    router.push(href);
  };

  const optionClass = (key: string) =>
    cn(
      "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-[120ms]",
      activeOption?.key === key ? "bg-light-surface-container" : "hover:bg-light-surface-container-low",
    );

  const desktop = variant === "desktop";

  const form = (
    <form
      ref={boxRef}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (activeOption) return go(activeOption.href);
        if (trimmed) go(seeAllHref);
      }}
      className={cn(
        "group/search relative items-center gap-2 rounded-full bg-light-surface-container-low py-1.5 pl-1.5 shadow-sm transition-[background-color,box-shadow,width] duration-200 ease-out focus-within:bg-light-surface-container-lowest focus-within:shadow-ambient focus-within:ring-2 focus-within:ring-light-primary",
        desktop ? "absolute inset-y-0 right-0 z-10 flex w-full pr-2 focus-within:w-[min(26rem,calc(100vw-4rem))]" : "flex pr-3",
      )}
    >
      <button
        type="submit"
        aria-label="Submit search"
        className={cn(
          "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-950 shadow-sm",
          desktop &&
            "transition-transform duration-200 ease-out group-focus-within/search:-rotate-12 group-focus-within/search:bg-light-primary group-focus-within/search:text-light-on-primary hover:scale-110 active:scale-90",
        )}
      >
        <ScanSearch className="size-[18px]" aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOption ? optionId(activeOption.key) : undefined}
        autoComplete="off"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            if (open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
              setActive(-1);
            }
            return;
          }
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          if (!options.length) return;
          event.preventDefault();
          setOpen(true);
          setActive((current) => {
            if (event.key === "ArrowDown") return current + 1 >= options.length ? 0 : current + 1;
            return current <= 0 ? options.length - 1 : current - 1;
          });
        }}
        aria-label="Search toys, ages, or brands"
        aria-keyshortcuts={desktop ? "/" : undefined}
        placeholder="Search robots, blocks, plush..."
        className="w-full border-none bg-transparent p-0 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-outline"
      />
      {desktop && (
        <kbd
          aria-hidden="true"
          className="rounded-sm bg-light-surface-container px-1.5 py-0.5 font-mono text-[11px] text-light-on-surface-variant transition-opacity duration-150 group-focus-within/search:opacity-0 max-2xl:hidden"
        >
          /
        </kbd>
      )}

      {showPanel && (
        <div
          className={cn(
            "absolute top-full z-50 mt-2 overflow-hidden rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-2 text-light-on-surface shadow-ambient animate-in fade-in slide-in-from-top-1 duration-150",
            desktop ? "right-0 w-[min(26rem,90vw)]" : "inset-x-0",
          )}
        >
          <ul id={listId} role="listbox" aria-label="Search suggestions" className="flex flex-col gap-0.5">
            {!data && (
              <li className="flex items-center gap-2 px-3 py-3 font-body text-body-sm text-light-on-surface-variant">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Searching…
              </li>
            )}

            {data && data.types.length > 0 && (
              <li role="presentation" className="px-3 pt-1 pb-0.5 font-body text-label-sm text-light-on-surface-variant">
                Types
              </li>
            )}
            {data?.types.map((type) => {
              const key = `type-${type.slug}`;
              return (
                <li key={key} id={optionId(key)} role="option" aria-selected={activeOption?.key === key}>
                  <Link
                    href={`/shop?category=${encodeURIComponent(type.slug)}`}
                    tabIndex={-1}
                    onClick={(event) => {
                      event.preventDefault();
                      go(`/shop?category=${encodeURIComponent(type.slug)}`);
                    }}
                    className={optionClass(key)}
                  >
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-900">
                      <Shapes className="size-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-body text-label-lg font-bold">{type.name}</span>
                      <span className="block truncate font-body text-body-sm text-light-on-surface-variant">
                        {type.parentName ? `Type · in ${type.parentName}` : "Type"}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}

            {data && data.products.length > 0 && (
              <li role="presentation" className="px-3 pt-2 pb-0.5 font-body text-label-sm text-light-on-surface-variant">
                Toys
              </li>
            )}
            {data?.products.map((product) => {
              const key = `toy-${product.slug}`;
              return (
                <li key={key} id={optionId(key)} role="option" aria-selected={activeOption?.key === key}>
                  <Link
                    href={`/shop/${encodeURIComponent(product.slug)}`}
                    tabIndex={-1}
                    onClick={(event) => {
                      event.preventDefault();
                      go(`/shop/${encodeURIComponent(product.slug)}`);
                    }}
                    className={optionClass(key)}
                  >
                    <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-light-surface-container">
                      {product.image && (
                        <Image src={product.image.url} alt="" fill sizes="36px" className="object-cover" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-body text-label-lg font-bold">{product.name}</span>
                      <span className="block truncate font-body text-body-sm text-light-on-surface-variant">
                        {product.categoryName}
                      </span>
                    </span>
                    <span className="shrink-0 font-body text-label-lg text-light-on-surface">
                      {product.priceVaries ? "From " : ""}
                      {formatInr(product.pricePaise)}
                    </span>
                  </Link>
                </li>
              );
            })}

            {data && data.types.length === 0 && data.products.length === 0 && (
              <li role="presentation" className="px-3 py-3 font-body text-body-sm text-light-on-surface-variant">
                No close matches for “{trimmed}”. Try another word, or see all results.
              </li>
            )}

            {data && (
              <li id={optionId("all")} role="option" aria-selected={activeOption?.key === "all"} className="mt-1 border-t border-light-outline-variant pt-1">
                <Link
                  href={seeAllHref}
                  tabIndex={-1}
                  onClick={(event) => {
                    event.preventDefault();
                    go(seeAllHref);
                  }}
                  className={cn(optionClass("all"), "justify-between font-body text-label-lg text-light-primary")}
                >
                  <span className="truncate">See all results for “{trimmed}”</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}
    </form>
  );

  // Desktop: a compact box in the header that widens over the menu while you type, so the
  // menu never gets pushed off the row. Wider at rest on very wide screens.
  return desktop ? <div className="relative hidden h-11 w-32 shrink-0 min-[1360px]:block 2xl:w-56">{form}</div> : form;
}
