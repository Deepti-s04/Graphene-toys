"use client";

import { Check, LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import type { AgeGroup } from "@/modules/catalog/constants";
import type { BrandDto, CategoryNode } from "@/modules/catalog/types";

import { AGE_OPTIONS, PRICE_RANGES, RELEVANCE_SORT, SHOP_SORTS } from "./shop-options";
import { useShopNavigation } from "./shop-navigation";

export type ActiveFilters = {
  q: string;
  category: string | null;
  age: AgeGroup | null;
  brands: string[];
  price: string | null;
  inStock: boolean;
  sort: string;
};

type FilterData = {
  categories: CategoryNode[];
  brands: BrandDto[];
  ageCounts: Record<AgeGroup, number>;
  active: ActiveFilters;
};

const SEARCH_DEBOUNCE_MS = 300;

export function activeFilterCount(active: ActiveFilters) {
  return (
    (active.q ? 1 : 0) +
    (active.category ? 1 : 0) +
    (active.age ? 1 : 0) +
    active.brands.length +
    (active.price ? 1 : 0) +
    (active.inStock ? 1 : 0)
  );
}

// ---------------------------------------------------------------------------
// Sidebar (desktop) and drawer (phones) share one panel.
// ---------------------------------------------------------------------------

export function ShopFilters(props: FilterData & { total: number }) {
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(props.active);
  const { pending } = useShopNavigation();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <aside aria-label="Filters" className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-28 max-h-[calc(100dvh-8rem)] overflow-y-auto pr-2 pb-gutter-lg">
          <FilterPanel {...props} />
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 self-start rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2.5 type-label-lg text-on-surface shadow-sm motion-state-change hover:bg-surface-container-low active:scale-95 lg:hidden"
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Filters
        {count > 0 && (
          <span className="flex h-5 min-w-5 animate-pop-in items-center justify-center rounded-full bg-primary px-1.5 type-label-sm text-on-primary tabular-nums">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 animate-in bg-on-surface/40 fade-in" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 left-0 flex w-[min(22rem,90vw)] animate-in flex-col bg-surface shadow-ambient duration-240 slide-in-from-left">
            <div className="flex items-center justify-between border-b border-outline-variant px-gutter-lg py-gutter-md">
              <h2 className="type-title-lg text-on-surface">Filters</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close filters"
                autoFocus
                className="inline-flex size-9 items-center justify-center rounded-full text-on-surface-variant motion-state-change hover:rotate-90 hover:bg-surface-container-low"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-gutter-lg py-gutter-md">
              <FilterPanel {...props} />
            </div>
            <div className="border-t border-outline-variant p-gutter-md">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-primary type-label-lg text-on-primary motion-state-change hover:bg-primary/90 active:scale-[0.98]"
              >
                {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
                Show {props.total} {props.total === 1 ? "toy" : "toys"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function FilterPanel({ categories, brands, ageCounts, active }: FilterData) {
  const { update } = useShopNavigation();
  const count = activeFilterCount(active);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <SearchBox initial={active.q} />

      {count > 0 && (
        <button
          type="button"
          onClick={() => update({ q: null, category: null, age: null, brand: null, price: null, inStock: null })}
          className="self-start type-label-lg text-primary underline-offset-4 hover:underline"
        >
          Clear all filters ({count})
        </button>
      )}

      <FilterGroup title="Category">
        <ul className="flex flex-col gap-0.5">
          <li>
            <OptionRow
              selected={!active.category}
              onSelect={() => update({ category: null })}
              label="All toys"
            />
          </li>
          {categories
            .filter((category) => category.productCount > 0)
            .map((category) => (
              <li key={category.slug}>
                <OptionRow
                  selected={active.category === category.slug}
                  onSelect={() => update({ category: category.slug })}
                  label={category.name}
                  count={category.productCount}
                />
                {category.children.filter((child) => child.productCount > 0).length > 0 && (
                  <ul className="ml-gutter-md border-l border-outline-variant pl-gutter-sm">
                    {category.children
                      .filter((child) => child.productCount > 0)
                      .map((child) => (
                        <li key={child.slug}>
                          <OptionRow
                            selected={active.category === child.slug}
                            onSelect={() => update({ category: child.slug })}
                            label={child.name}
                            count={child.productCount}
                          />
                        </li>
                      ))}
                  </ul>
                )}
              </li>
            ))}
        </ul>
      </FilterGroup>

      <FilterGroup title="Age">
        <div className="flex flex-wrap gap-2">
          {AGE_OPTIONS.map((option) => {
            const selected = active.age === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => update({ age: selected ? null : option.value })}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 type-label-lg motion-state-change active:scale-95",
                  selected
                    ? "border-primary bg-primary text-on-primary"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-outline hover:bg-surface-container-low",
                )}
              >
                {selected && <Check className="size-3.5 animate-pop-in" aria-hidden="true" />}
                {option.label}
                <span className={cn("type-label-sm tabular-nums", selected ? "text-on-primary/80" : "text-on-surface-variant")}>
                  {ageCounts[option.value]}
                </span>
              </button>
            );
          })}
        </div>
      </FilterGroup>

      <FilterGroup title="Price">
        <ul className="flex flex-col gap-0.5">
          {PRICE_RANGES.map((range) => (
            <li key={range.id}>
              <OptionRow
                selected={active.price === range.id}
                onSelect={() => update({ price: active.price === range.id ? null : range.id })}
                label={range.label}
              />
            </li>
          ))}
        </ul>
      </FilterGroup>

      <FilterGroup title="Brand">
        <ul className="flex flex-col gap-0.5">
          {brands
            .filter((brand) => brand.productCount > 0)
            .map((brand) => {
              const selected = active.brands.includes(brand.slug);
              const next = selected ? active.brands.filter((slug) => slug !== brand.slug) : [...active.brands, brand.slug];
              return (
                <li key={brand.slug}>
                  <OptionRow
                    kind="checkbox"
                    selected={selected}
                    onSelect={() => update({ brand: next.length ? next.join(",") : null })}
                    label={brand.name}
                    count={brand.productCount}
                  />
                </li>
              );
            })}
        </ul>
      </FilterGroup>

      <FilterGroup title="Availability">
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-2 motion-state-change hover:bg-surface-container-low">
          <span className="type-body-md text-on-surface">In stock only</span>
          <input
            type="checkbox"
            role="switch"
            checked={active.inStock}
            onChange={(event) => update({ inStock: event.target.checked ? "true" : null })}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className="relative h-6 w-10 rounded-full bg-outline-variant transition-colors duration-200 peer-checked:bg-tertiary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow-sm after:transition-transform after:duration-200 after:ease-standard peer-checked:after:translate-x-4"
          />
        </label>
      </FilterGroup>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="mb-gutter-sm type-title-md text-on-surface">{title}</legend>
      {children}
    </fieldset>
  );
}

function OptionRow({
  selected,
  onSelect,
  label,
  count,
  kind = "radio",
}: {
  selected: boolean;
  onSelect: () => void;
  label: string;
  count?: number;
  kind?: "radio" | "checkbox";
}) {
  return (
    <button
      type="button"
      role={kind}
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "group flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left motion-state-change hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        selected && "bg-surface-container-low",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-[18px] shrink-0 items-center justify-center border-2 motion-state-change",
          kind === "radio" ? "rounded-full" : "rounded-sm",
          selected ? "border-primary bg-primary text-on-primary" : "border-outline group-hover:border-on-surface-variant",
        )}
      >
        {selected &&
          (kind === "radio" ? (
            <span className="size-1.5 animate-pop-in rounded-full bg-on-primary" />
          ) : (
            <Check className="size-3 animate-pop-in" strokeWidth={3} />
          ))}
      </span>
      <span className={cn("flex-1 type-body-md", selected ? "font-semibold text-on-surface" : "text-on-surface")}>{label}</span>
      {count !== undefined && <span className="type-label-sm text-on-surface-variant tabular-nums">{count}</span>}
    </button>
  );
}

function SearchBox({ initial }: { initial: string }) {
  const { update, pending } = useShopNavigation();
  const [value, setValue] = useState(initial);
  const lastSent = useRef(initial);

  // Follow the URL when it changes from elsewhere (back button, "Clear all").
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync input with URL state
    setValue(initial);
    lastSent.current = initial;
  }, [initial]);

  useEffect(() => {
    const term = value.trim();
    if (term === lastSent.current) return;
    const id = setTimeout(() => {
      lastSent.current = term;
      update({ q: term || null, sort: null });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on the typed value only
  }, [value]);

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const term = value.trim();
        lastSent.current = term;
        update({ q: term || null, sort: null });
      }}
    >
      <label className="flex items-center gap-2 rounded-md border border-input bg-surface-container-lowest px-3 motion-state-change focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
        {pending && value.trim() ? (
          <LoaderCircle className="size-4 shrink-0 animate-spin text-on-surface-variant" aria-hidden="true" />
        ) : (
          <Search className="size-4 shrink-0 text-on-surface-variant" aria-hidden="true" />
        )}
        <span className="sr-only">Search toys</span>
        <input
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="Search toys"
          enterKeyHint="search"
          maxLength={100}
          className="h-11 w-full border-none bg-transparent type-body-md text-on-surface outline-none placeholder:text-outline"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setValue("")}
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-on-surface-variant motion-state-change hover:bg-surface-container hover:text-on-surface"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </label>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Toolbar above the grid: sort and removable chips for each active filter.
// ---------------------------------------------------------------------------

export function SortSelect({ active }: { active: ActiveFilters }) {
  const { update } = useShopNavigation();
  const options = active.q ? [RELEVANCE_SORT, ...SHOP_SORTS] : SHOP_SORTS;
  return (
    <label className="inline-flex items-center gap-2 type-label-lg text-on-surface-variant">
      Sort by
      <select
        value={active.sort}
        onChange={(event) => update({ sort: event.target.value })}
        className="h-10 rounded-full border border-outline-variant bg-surface-container-lowest px-3 type-label-lg text-on-surface shadow-sm motion-state-change hover:border-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ActiveFilterChips({
  active,
  labels,
}: {
  active: ActiveFilters;
  labels: { category?: string; brands: Record<string, string>; price?: string; age?: string };
}) {
  const { update } = useShopNavigation();
  const chips: { key: string; label: string; clear: () => void }[] = [];
  if (active.q) chips.push({ key: "q", label: `“${active.q}”`, clear: () => update({ q: null, sort: null }) });
  if (active.category && labels.category)
    chips.push({ key: "category", label: labels.category, clear: () => update({ category: null }) });
  if (active.age && labels.age) chips.push({ key: "age", label: labels.age, clear: () => update({ age: null }) });
  for (const slug of active.brands) {
    const rest = active.brands.filter((other) => other !== slug);
    chips.push({
      key: `brand-${slug}`,
      label: labels.brands[slug] ?? slug,
      clear: () => update({ brand: rest.length ? rest.join(",") : null }),
    });
  }
  if (active.price && labels.price) chips.push({ key: "price", label: labels.price, clear: () => update({ price: null }) });
  if (active.inStock) chips.push({ key: "inStock", label: "In stock", clear: () => update({ inStock: null }) });

  if (chips.length === 0) return null;
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <li key={chip.key}>
          <span className="inline-flex animate-pop-in items-center gap-1 rounded-full bg-surface-container py-1 pr-1 pl-3 type-label-sm text-on-surface">
            {chip.label}
            <button
              type="button"
              onClick={chip.clear}
              aria-label={`Remove filter: ${chip.label}`}
              className="inline-flex size-6 items-center justify-center rounded-full motion-state-change hover:rotate-90 hover:bg-surface-container-high"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}
