"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";

import { setTheme, useTheme, type ThemeChoice } from "@/components/theme/theme";
import { cn } from "@/lib/utils";

// My account → Appearance (ADR-039): light, dark or match the device, for the whole site.
// Saved on this device; every page picks it up before it paints.

const OPTIONS: { value: ThemeChoice; label: string; detail: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", detail: "Bright and cheerful", icon: Sun },
  { value: "dark", label: "Dark", detail: "Easy on the eyes at night", icon: Moon },
  { value: "system", label: "Match my device", detail: "Follows your phone or computer", icon: Monitor },
];

export function AppearanceSettings() {
  const { choice } = useTheme();

  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {OPTIONS.map(({ value, label, detail, icon: Icon }) => {
        const selected = choice === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setTheme(value)}
            className={cn(
              "group relative flex flex-col gap-3 rounded-lg border p-3 text-left motion-state-change active:scale-[0.98]",
              selected
                ? "border-light-primary bg-light-primary/5 shadow-sm"
                : "border-light-outline-variant hover:-translate-y-0.5 hover:border-light-outline hover:shadow-sm",
            )}
          >
            <Preview value={value} />
            <span className="flex items-center gap-2">
              <Icon
                className={cn(
                  "size-4 transition-transform duration-200 group-hover:rotate-12",
                  selected ? "text-light-primary" : "text-light-on-surface-variant",
                )}
                aria-hidden="true"
              />
              <span className="flex flex-col">
                <span className="font-body text-label-lg text-light-on-surface">{label}</span>
                <span className="font-body text-label-sm text-light-on-surface-variant">{detail}</span>
              </span>
            </span>
            {selected && (
              <span className="absolute top-2 right-2 flex size-5 animate-pop-in items-center justify-center rounded-full bg-light-primary text-light-on-primary">
                <Check className="size-3" strokeWidth={3} aria-hidden="true" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** A tiny page mock-up in that theme's colours (fixed, so it reads the same in either theme). */
function Preview({ value }: { value: ThemeChoice }) {
  const page = (dark: boolean) => (
    <span
      className="flex h-full flex-1 flex-col gap-1.5 p-2"
      style={{ background: dark ? "#15110f" : "#faf8f5" }}
    >
      <span className="h-1.5 w-10 rounded-full" style={{ background: dark ? "#f5ece6" : "#3a0606", opacity: 0.8 }} />
      <span className="flex gap-1.5">
        {[0, 1].map((i) => (
          <span
            key={i}
            className="h-6 flex-1 rounded"
            style={{ background: dark ? "#241e1b" : "#ffffff", boxShadow: dark ? "none" : "0 1px 2px rgb(0 0 0 / 0.08)" }}
          />
        ))}
      </span>
      <span className="h-2 w-8 rounded-full" style={{ background: dark ? "#dc241b" : "#c20500" }} />
    </span>
  );

  return (
    <span aria-hidden="true" className="flex h-20 overflow-hidden rounded-md border border-light-outline-variant">
      {value === "system" ? (
        <>
          {page(false)}
          {page(true)}
        </>
      ) : (
        page(value === "dark")
      )}
    </span>
  );
}
