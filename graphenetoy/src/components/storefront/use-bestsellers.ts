"use client";

import { useEffect, useMemo, useState } from "react";

import { bestsellerStats } from "@/app/(store)/bestseller-actions";
import { rankBestsellers, type BestsellerStats, type RankedToy } from "@/modules/catalog/bestsellers";

import { useStorefrontData } from "./storefront-data";

// The shop's toys ranked as bestsellers (ADR-033): sales, rating and review count. Starts from the
// toys' own order (newest first, no sales known) so the first paint has an order, then re-ranks once
// the live sales arrive. One request per page load, shared by the header menu and /bestsellers.

let pending: Promise<BestsellerStats> | null = null;
let loaded: BestsellerStats | null = null;

export function useBestsellers(): RankedToy[] {
  const { toys } = useStorefrontData();
  const [stats, setStats] = useState<BestsellerStats | null>(loaded);

  useEffect(() => {
    if (loaded) return;
    let live = true;
    pending ??= bestsellerStats();
    pending.then((result) => {
      loaded = result;
      if (live) setStats(result);
    });
    return () => {
      live = false;
    };
  }, []);

  return useMemo(() => rankBestsellers(toys, stats ?? {}), [toys, stats]);
}
