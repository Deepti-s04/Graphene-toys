"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { myKidsForBrowsing, type KidBrowseOption } from "@/app/(store)/kid-actions";
import { cn } from "@/lib/utils";

import type { AgeFilter } from "./storefront-provider";

// "Shop for a kid" pill, top right of Curated toys (ADR-030, layout per the owner's mock-up):
// kids' initials in little circles, then a menu of names. Picking a kid selects the age chip
// for that kid's age today. One kid: the pill reads "Shop for <name>" and picks straight away.
// Signed out or no kid profiles: nothing.

const AVATAR_TINTS = [
  "bg-rose-100 text-rose-800",
  "bg-emerald-100 text-emerald-800",
  "bg-sky-100 text-sky-800",
  "bg-violet-100 text-violet-800",
];
/** Initials shown in the pill before the "+" circle. */
const MAX_AVATARS = 2;

const pillClass =
  "inline-flex items-center gap-2.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-3.5 pl-1.5 font-body text-label-lg text-light-on-surface shadow-sm transition-[box-shadow,translate] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary";

function initial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

function ageLabel(group: string) {
  return `${group.replace("-", "–")} yrs`;
}

function Avatars({ kids }: { kids: KidBrowseOption[] }) {
  return (
    <span className="flex -space-x-1.5" aria-hidden="true">
      {kids.slice(0, MAX_AVATARS).map((kid, i) => (
        <span
          key={`${kid.name}-${i}`}
          className={cn(
            "inline-flex size-7 items-center justify-center rounded-full font-body text-label-sm font-bold ring-2 ring-light-surface-container-lowest",
            AVATAR_TINTS[i % AVATAR_TINTS.length],
          )}
        >
          {initial(kid.name)}
        </span>
      ))}
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-amber-100 text-amber-900 ring-2 ring-light-surface-container-lowest">
        <Plus className="size-3.5" />
      </span>
    </span>
  );
}

export function BrowseForKid({ age, onPick }: { age: AgeFilter; onPick: (age: AgeFilter) => void }) {
  const [kids, setKids] = useState<KidBrowseOption[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    let live = true;
    myKidsForBrowsing().then(
      (list) => live && setKids(list),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (kids.length === 0) return null;

  if (kids.length === 1) {
    const kid = kids[0];
    const active = age === kid.ageGroup;
    return (
      <button
        type="button"
        aria-pressed={active}
        onClick={() => onPick(kid.ageGroup)}
        className={cn(pillClass, active && "ring-2 ring-light-primary")}
      >
        <Avatars kids={kids} />
        Shop for {kid.name}
      </button>
    );
  }

  // The picked kid counts only while their age chip is still the one selected.
  const current = picked !== null && kids[picked]?.ageGroup === age ? picked : null;

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className={pillClass}
      >
        <Avatars kids={kids} />
        {current !== null ? `Shop for ${kids[current].name}` : "Shop for a kid"}
        <ChevronDown
          className={cn("size-4 text-light-primary transition-transform duration-200", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Shop for a kid"
          className="absolute right-0 z-30 mt-2 w-60 rounded-2xl border border-light-outline-variant bg-light-surface-container-lowest p-1.5 shadow-ambient animate-in fade-in slide-in-from-top-1 duration-150"
        >
          {kids.map((kid, index) => (
            <button
              key={`${kid.name}-${index}`}
              type="button"
              role="menuitemradio"
              aria-checked={current === index}
              onClick={() => {
                setPicked(index);
                setOpen(false);
                onPick(kid.ageGroup);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-[120ms] hover:bg-light-surface-container-low focus-visible:bg-light-surface-container-low focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "inline-flex size-8 shrink-0 items-center justify-center rounded-full font-body text-label-lg font-bold",
                  AVATAR_TINTS[index % AVATAR_TINTS.length],
                )}
              >
                {initial(kid.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-body text-label-lg font-bold text-light-on-surface">{kid.name}</span>
                <span className="block font-body text-body-sm text-light-on-surface-variant">{ageLabel(kid.ageGroup)}</span>
              </span>
              {current === index && <Check className="size-4 text-light-primary" aria-hidden="true" />}
            </button>
          ))}
          <Link
            href="/account#my-account"
            role="menuitem"
            className="mt-1 flex items-center gap-3 rounded-xl border-t border-light-outline-variant px-2.5 py-2 font-body text-label-lg text-light-primary transition-colors duration-[120ms] hover:bg-light-surface-container-low"
          >
            <span aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-full bg-amber-100 text-amber-900">
              <Plus className="size-4" />
            </span>
            Add a kid profile
          </Link>
        </div>
      )}
    </div>
  );
}
