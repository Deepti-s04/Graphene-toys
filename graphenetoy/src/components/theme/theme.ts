"use client";

import { useSyncExternalStore } from "react";

// Light / dark / match-device theme for the whole site (ADR-039). The choice is saved on this
// device (localStorage) and applied as <html class="dark">. THEME_SCRIPT runs in <head> before
// the first paint so the page never flashes the wrong theme; it also follows the device
// setting while "system" is chosen and keeps other tabs in step.

import { DEFAULT_THEME, THEME_EVENT, THEME_STORAGE_KEY, type ThemeChoice } from "./theme-script";

export type { ThemeChoice };

function readChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" || value === "system" ? value : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

export function setTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  const apply = (window as Window & { __grapheneApplyTheme?: () => void }).__grapheneApplyTheme;
  if (apply) {
    apply();
  } else {
    document.documentElement.classList.toggle(
      "dark",
      choice === "dark" || (choice === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches),
    );
  }
}

/** The saved choice, and whether the page is dark right now. Null until hydrated. */
export function useTheme(): { choice: ThemeChoice | null; isDark: boolean } {
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);
  const isDark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  return { choice, isDark };
}
