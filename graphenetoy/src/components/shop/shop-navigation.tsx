"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, use, useTransition, type ReactNode } from "react";

import { cn } from "@/lib/utils";

// Shop state lives in the URL (?category=…&age=…&page=2), so results are shareable and
// the back button works. Filters call `update()`; while the server renders the new
// results, `pending` dims the grid instead of blanking it.

type ShopNavigation = {
  pending: boolean;
  /** Set (string) or remove (null) query keys. Any filter change goes back to page 1. */
  update: (changes: Record<string, string | null>) => void;
  params: URLSearchParams;
};

const ShopNavigationContext = createContext<ShopNavigation | null>(null);

export function useShopNavigation(): ShopNavigation {
  const value = use(ShopNavigationContext);
  if (!value) throw new Error("useShopNavigation must be used inside <ShopNavigationProvider>");
  return value;
}

export function ShopNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") next.delete(key);
      else next.set(key, value);
    }
    if (!("page" in changes)) next.delete("page");
    const query = next.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <ShopNavigationContext value={{ pending, update, params: new URLSearchParams(searchParams) }}>
      {children}
    </ShopNavigationContext>
  );
}

/** Wraps the results: dims and marks busy while a filter change is loading. */
export function ResultsRegion({ children, className }: { children: ReactNode; className?: string }) {
  const { pending } = useShopNavigation();
  return (
    <div
      id="results"
      aria-busy={pending || undefined}
      className={cn(
        "scroll-mt-28 transition-[opacity,filter] duration-200 ease-standard",
        pending && "pointer-events-none opacity-55 saturate-50",
        className,
      )}
    >
      {children}
    </div>
  );
}
