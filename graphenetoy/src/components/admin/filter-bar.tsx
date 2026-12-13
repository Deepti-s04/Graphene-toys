"use client";

import Link from "next/link";

import { fieldClass } from "./ui";

export type FilterSelect = {
  name: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
};

/**
 * Dropdown filters for an admin list. A plain GET form: picking an option reloads the page
 * with the choice in the URL, so filtered views can be bookmarked or shared. `keep` carries
 * the other active filters (search text, status tab) through as hidden fields.
 */
export function FilterBar({
  action,
  selects,
  keep,
}: {
  action: string;
  selects: FilterSelect[];
  keep?: Record<string, string | undefined>;
}) {
  const active = selects.some((s) => s.value);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      {Object.entries(keep ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {selects.map((s) => (
        <label key={s.name} className="flex flex-col gap-1">
          <span className="type-label-sm text-on-surface-variant">{s.label}</span>
          <select
            name={s.name}
            defaultValue={s.value}
            onChange={(event) => event.currentTarget.form?.requestSubmit()}
            className={`${fieldClass} min-w-40 py-2`}
          >
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      ))}
      {active && (
        <Link
          href={`${action}${keep && Object.values(keep).some(Boolean) ? `?${new URLSearchParams(Object.entries(keep).filter(([, v]) => v) as [string, string][]).toString()}` : ""}`}
          className="pb-2.5 type-label-lg text-primary hover:underline"
        >
          Clear filters
        </Link>
      )}
    </form>
  );
}
