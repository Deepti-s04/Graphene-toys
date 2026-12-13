"use client";

import Image from "next/image";
import Link from "next/link";
import { PartyPopper, X } from "lucide-react";
import { useEffect } from "react";

import { formatInr } from "@/lib/money";

import { useStorefront } from "./storefront-provider";

// Slide-over bag preview. The subtotal is display-only: at checkout the server computes
// every price and total (RFC §4.3, §6.4).
export function BagDrawer() {
  const { bag, bagOpen, closeBag, changeQty } = useStorefront();
  const subtotal = bag.reduce((sum, line) => sum + line.toy.pricePaise * line.qty, 0);

  useEffect(() => {
    if (!bagOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeBag();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bagOpen, closeBag]);

  if (!bagOpen) return null;

  return (
    <>
      <div onClick={closeBag} className="fixed inset-0 z-40 bg-light-on-surface/35" aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping bag"
        className="fixed top-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col justify-between border-l border-light-outline-variant bg-light-surface-container-lowest p-6"
      >
        <div className="flex min-h-0 flex-col gap-6">
          <div className="flex items-center justify-between border-b border-light-outline-variant/50 pb-4">
            <h2 className="font-headline text-headline-md text-light-on-surface">Your bag</h2>
            <button
              type="button"
              onClick={closeBag}
              aria-label="Close bag"
              autoFocus
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto pr-1">
            {bag.length === 0 ? (
              <p className="py-8 text-center font-body text-body-md text-light-on-surface-variant">
                Your bag is empty. Add a toy to get started.
              </p>
            ) : (
              bag.map(({ toy, qty }) => (
                <div key={toy.id} className="flex items-center gap-4 rounded-lg bg-light-surface-container-low p-3">
                  {toy.image ? (
                    <Image
                      src={toy.image}
                      alt={toy.name}
                      width={128}
                      height={128}
                      style={{ objectPosition: toy.imagePosition }}
                      className="h-16 w-16 shrink-0 rounded-md bg-light-surface-container-lowest object-cover"
                    />
                  ) : (
                    <span aria-hidden="true" className="h-16 w-16 shrink-0 rounded-md bg-amber-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-headline text-title-md text-light-on-surface">{toy.name}</h4>
                    <p className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                      {formatInr(toy.pricePaise)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <QtyButton label={`Decrease ${toy.name} quantity`} onClick={() => changeQty(toy.id, -1)}>
                      −
                    </QtyButton>
                    <span className="w-5 text-center font-mono text-mono-md tabular-nums">{qty}</span>
                    <QtyButton label={`Increase ${toy.name} quantity`} onClick={() => changeQty(toy.id, 1)} disabled={toy.maxQty !== undefined && qty >= toy.maxQty}>
                      +
                    </QtyButton>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-light-outline-variant/50 pt-4">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-md text-light-on-surface-variant">Subtotal</span>
            <span className="font-headline text-title-lg text-light-on-surface tabular-nums">{formatInr(subtotal)}</span>
          </div>
          <p className="font-body text-label-sm text-light-tertiary">Shipping and taxes are calculated at checkout.</p>
          {bag.length > 0 && (
            <Link
              href="/checkout"
              onClick={closeBag}
              className="xmas-cta w-full rounded-full bg-light-primary py-3 text-center font-body text-label-lg text-light-on-primary transition-colors duration-[120ms] hover:bg-light-primary-container"
            >
              Proceed to checkout
            </Link>
          )}
        </div>
      </aside>
    </>
  );
}

function QtyButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-7 w-7 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container disabled:opacity-35 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

export function ActionToast() {
  const { toast } = useStorefront();
  return (
    <div role="status" aria-live="polite" className="fixed right-6 bottom-6 z-50">
      {toast && (
        <div
          key={toast.id}
          className="inline-flex animate-pop-in items-center gap-2.5 rounded-full bg-light-inverse-surface px-5 py-3 text-light-inverse-on-surface"
        >
          <PartyPopper className="size-[18px] text-light-secondary-fixed" aria-hidden="true" />
          <span className="font-body text-label-lg">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
