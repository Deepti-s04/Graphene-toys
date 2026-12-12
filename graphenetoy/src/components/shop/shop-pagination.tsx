import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

// Numbered pagination for /shop. Plain links (no JavaScript needed), keeping every
// filter in the URL and changing only `page`.

/** 1 … 4 5 6 … 12: first, last, and two either side of the current page. */
function pageList(current: number, total: number): (number | "gap")[] {
  const pages = new Set([1, total, current - 1, current, current + 1]);
  if (current <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((p) => pages.add(p));
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((page, i) => {
    if (i > 0 && page - sorted[i - 1] > 1) out.push("gap");
    out.push(page);
  });
  return out;
}

export function ShopPagination({
  page,
  totalPages,
  params,
}: {
  page: number;
  totalPages: number;
  params: Record<string, string>;
}) {
  if (totalPages <= 1) return null;

  const href = (target: number) => {
    const search = new URLSearchParams(params);
    if (target <= 1) search.delete("page");
    else search.set("page", String(target));
    const query = search.toString();
    return `/shop${query ? `?${query}` : ""}#results`;
  };

  const stepClass =
    "inline-flex h-10 items-center gap-1 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 type-label-lg text-on-surface motion-state-change hover:-translate-y-0.5 hover:border-outline hover:shadow-sm active:translate-y-0 active:scale-95";
  const disabledClass =
    "inline-flex h-10 items-center gap-1 rounded-full border border-outline-variant/60 px-3.5 type-label-lg text-on-surface-variant/50";

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(stepClass, "group")} rel="prev">
          <ChevronLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" />
          Previous
        </Link>
      ) : (
        <span className={disabledClass} aria-disabled="true">
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </span>
      )}

      <ol className="flex items-center gap-1">
        {pageList(page, totalPages).map((item, i) =>
          item === "gap" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 type-label-lg text-on-surface-variant">
              …
            </li>
          ) : (
            <li key={item}>
              {item === page ? (
                <span
                  aria-current="page"
                  className="xmas-cta inline-flex size-10 items-center justify-center rounded-full bg-primary type-label-lg text-on-primary shadow-sm tabular-nums"
                >
                  {item}
                </span>
              ) : (
                <Link
                  href={href(item)}
                  aria-label={`Page ${item}`}
                  className="inline-flex size-10 items-center justify-center rounded-full type-label-lg text-on-surface tabular-nums motion-state-change hover:-translate-y-0.5 hover:bg-surface-container-low active:scale-90"
                >
                  {item}
                </Link>
              )}
            </li>
          ),
        )}
      </ol>

      {page < totalPages ? (
        <Link href={href(page + 1)} className={cn(stepClass, "group")} rel="next">
          Next
          <ChevronRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      ) : (
        <span className={disabledClass} aria-disabled="true">
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
