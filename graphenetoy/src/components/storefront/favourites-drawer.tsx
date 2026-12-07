"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag, X } from "lucide-react";
import { useEffect } from "react";

import { formatInr } from "@/lib/money";
import { useHydrated } from "@/lib/use-hydrated";
import { SAMPLE_TOYS } from "@/modules/catalog/sample-toys";

import { useStorefront } from "./storefront-provider";

type Row = { id: string; name: string; href: string; image: string | null; pricePaise: number; sampleId?: string };

// Slide-over "Favourites" tab, same shape as the bag drawer. Saved toys live on this device
// (favourites-store.ts): sample toys are looked up by id, catalogue toys carry their own details.
export function FavouritesDrawer() {
  const { wishlist, favouriteItems, favouritesOpen, closeFavourites, toggleWishlist, addToBag } = useStorefront();
  const hydrated = useHydrated();

  useEffect(() => {
    if (!favouritesOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeFavourites();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [favouritesOpen, closeFavourites]);

  if (!favouritesOpen || !hydrated) return null;

  const rows: Row[] = [];
  for (const id of wishlist) {
    const sample = SAMPLE_TOYS.find((toy) => toy.id === id);
    if (sample) {
      rows.push({ id, name: sample.name, href: `/shop/${sample.id}`, image: sample.image, pricePaise: sample.pricePaise, sampleId: sample.id });
      continue;
    }
    const item = favouriteItems.get(id);
    if (item) rows.push(item);
  }
  rows.reverse(); // newest first

  return (
    <>
      <div onClick={closeFavourites} className="fixed inset-0 z-40 bg-light-on-surface/35" aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Favourites"
        className="fixed top-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col border-l border-light-outline-variant bg-light-surface-container-lowest p-6"
      >
        <div className="flex items-center justify-between border-b border-light-outline-variant/50 pb-4">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Favourites{rows.length > 0 && <span className="ml-2 font-mono text-mono-md text-light-on-surface-variant">{rows.length}</span>}
          </h2>
          <button
            type="button"
            onClick={closeFavourites}
            aria-label="Close favourites"
            autoFocus
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-6 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <Heart className="size-10 text-light-secondary" aria-hidden="true" />
              <p className="font-body text-body-md text-light-on-surface-variant">
                No favourites yet. Tap the heart on a toy to save it here.
              </p>
              <Link
                href="/shop"
                onClick={closeFavourites}
                className="rounded-full bg-light-primary px-5 py-2.5 font-body text-label-lg text-light-on-primary hover:bg-light-primary-container"
              >
                Browse toys
              </Link>
            </div>
          ) : (
            rows.map((row) => (
              <div key={row.id} className="flex items-center gap-4 rounded-lg bg-light-surface-container-low p-3">
                <Link href={row.href} onClick={closeFavourites} className="shrink-0">
                  {row.image ? (
                    <Image src={row.image} alt="" width={128} height={128} className="h-16 w-16 rounded-md bg-light-surface-container-lowest object-cover" />
                  ) : (
                    <span aria-hidden="true" className="block h-16 w-16 rounded-md bg-amber-100" />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={row.href} onClick={closeFavourites} className="font-headline text-title-md text-light-on-surface hover:text-light-primary">
                    {row.name}
                  </Link>
                  <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">{formatInr(row.pricePaise)}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <button
                    type="button"
                    onClick={() => toggleWishlist(row.id)}
                    aria-label={`Remove ${row.name} from favourites`}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-light-secondary hover:bg-light-surface-container"
                  >
                    <Heart className="size-4 fill-current" aria-hidden="true" />
                  </button>
                  {row.sampleId ? (
                    <button
                      type="button"
                      onClick={() => {
                        addToBag(row.sampleId!);
                        closeFavourites();
                      }}
                      aria-label={`Add ${row.name} to bag`}
                      className="inline-flex items-center gap-1 rounded-full bg-light-primary px-3 py-1.5 font-body text-label-sm text-light-on-primary hover:bg-light-primary-container"
                    >
                      <ShoppingBag className="size-3.5" aria-hidden="true" /> Add
                    </button>
                  ) : (
                    <Link
                      href={row.href}
                      onClick={closeFavourites}
                      className="rounded-full border border-light-outline-variant px-3 py-1.5 font-body text-label-sm text-light-on-surface hover:bg-light-surface-container"
                    >
                      View
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </>
  );
}
