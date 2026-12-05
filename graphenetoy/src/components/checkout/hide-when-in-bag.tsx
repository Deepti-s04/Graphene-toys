"use client";

import type { ReactNode } from "react";

import { useStorefront } from "@/components/storefront/storefront-provider";
import { useHydrated } from "@/lib/use-hydrated";

/** Renders nothing once the variant is in the bag, so suggestions never repeat the order. */
export function HideWhenInBag({ variantId, children }: { variantId: string; children: ReactNode }) {
  const { bag } = useStorefront();
  const hydrated = useHydrated();
  return hydrated && bag.some((line) => line.toy.id === variantId) ? null : children;
}
