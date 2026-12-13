"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const noopSubscribe = () => () => {};

/**
 * Renders its children only in the browser, after hydration. Used for the purely decorative,
 * pseudo-random snow and twinkles (ADR-036): with nothing in the server HTML there is nothing for
 * React to compare, so a stale bundle or any engine float difference can never cause a hydration
 * mismatch. The decorations are aria-hidden, so search engines and screen readers lose nothing.
 */
export function AfterHydration({ children }: { children: ReactNode }) {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  return hydrated ? children : null;
}
