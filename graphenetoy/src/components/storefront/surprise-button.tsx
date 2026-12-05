"use client";

import { Dices } from "lucide-react";

import { cn } from "@/lib/utils";

import { useStorefront } from "./storefront-provider";

// Secondary pill button that picks a random toy and highlights it in the catalogue.
export function SurpriseButton({
  children,
  wiggle = false,
  size = "lg",
}: {
  children: React.ReactNode;
  wiggle?: boolean;
  size?: "lg" | "md";
}) {
  const { pickSurpriseToy } = useStorefront();
  return (
    <button
      type="button"
      onClick={pickSurpriseToy}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-body text-label-lg text-light-on-surface shadow-sm transition-[background-color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:bg-amber-50 hover:shadow-md",
        size === "lg"
          ? "px-6 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 active:scale-95"
          : "px-5 py-2.5",
      )}
    >
      <Dices className={cn("size-[18px] text-light-secondary", wiggle && "animate-wiggle")} aria-hidden="true" />
      <span>{children}</span>
    </button>
  );
}
