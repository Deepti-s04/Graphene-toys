"use client";

import { useEffect, useState } from "react";

import { bestsellerStats } from "@/app/(store)/bestseller-actions";
import { rankBestsellers, type BestsellerStats, type RankedToy } from "@/modules/catalog/bestsellers";
import { SAMPLE_TOYS } from "@/modules/catalog/sample-toys";

// The landing toys ranked as bestsellers (ADR-033): sales, rating and review count. Starts
// from the sample figures (no sales) so the first paint has an order, then re-ranks once the
// live stats arrive. One request per page load, shared by the header menu and /bestsellers.

const INITIAL = rankBestsellers(SAMPLE_TOYS);
let pending: Promise<BestsellerStats> | null = null;
let loaded: RankedToy[] | null = null;

export function useBestsellers(): RankedToy[] {
  const [ranked, setRanked] = useState<RankedToy[]>(() => loaded ?? INITIAL);

  useEffect(() => {
    if (loaded) return;
    let live = true;
    pending ??= bestsellerStats();
    pending.then((stats) => {
      loaded = rankBestsellers(SAMPLE_TOYS, stats);
      if (live) setRanked(loaded);
    });
    return () => {
      live = false;
    };
  }, []);

  return ranked;
}
