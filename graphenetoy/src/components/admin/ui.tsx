import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

import type { OrderStatus } from "@/generated/prisma/client";
import { badgeVariants } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card as ShadCard, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table as ShadTable, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

// Small building blocks shared by the admin pages. Server components (no state).

export const fieldClass =
  "w-full rounded-md border border-outline bg-surface-container-lowest px-3 py-2 type-body-md text-on-surface placeholder:text-on-surface-variant/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60";

// Admin buttons are shadcn's Button variants as class names, so they work on <button>, <Link> and <a>.
export const buttonClass = {
  primary: buttonVariants({ variant: "default", size: "lg" }),
  secondary: buttonVariants({ variant: "outline", size: "lg" }),
  danger: buttonVariants({ variant: "destructive", size: "lg" }),
} as const;

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-gutter-md">
      <div className="flex flex-col gap-1">
        <h1 className="type-headline-lg text-on-surface">{title}</h1>
        {description && <p className="type-body-md text-on-surface-variant">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <ShadCard className={cn("gap-0 py-0 shadow-xs", className)}>
      {title && (
        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b px-5 py-3.5">
          <CardTitle className="type-title-md text-foreground">{title}</CardTitle>
          {action}
        </CardHeader>
      )}
      <CardContent className="p-5">{children}</CardContent>
    </ShadCard>
  );
}

const ORDER_BADGE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-900",
  CONFIRMED: "bg-sky-100 text-sky-900",
  PROCESSING: "bg-indigo-100 text-indigo-900",
  READY_TO_SHIP: "bg-violet-100 text-violet-900",
  SHIPPED: "bg-cyan-100 text-cyan-900",
  DELIVERED: "bg-emerald-100 text-emerald-900",
  CANCELLED: "bg-surface-container text-on-surface-variant",
  RETURN_REQUESTED: "bg-rose-100 text-rose-900",
  RETURNED: "bg-surface-container text-on-surface-variant",
};

const badgeBase = cn(badgeVariants({ variant: "secondary" }), "h-auto border-transparent px-2.5 py-0.5 type-label-sm");

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" | "info" }) {
  const tones = {
    neutral: "bg-muted text-muted-foreground",
    good: "bg-emerald-100 text-emerald-900",
    warn: "bg-amber-100 text-amber-900",
    bad: "bg-rose-100 text-rose-900",
    info: "bg-sky-100 text-sky-900",
  } as const;
  return <span className={cn(badgeBase, tones[tone])}>{children}</span>;
}

export function OrderBadge({ status, label }: { status: OrderStatus; label: string }) {
  return <span className={cn(badgeBase, ORDER_BADGE[status])}>{label}</span>;
}

/** Link-based filter tabs; the active one is solid. */
export function FilterTabs({ tabs }: { tabs: { href: string; label: string; count?: number; active: boolean }[] }) {
  return (
    <nav className="flex flex-wrap gap-2" aria-label="Filter">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 type-label-lg motion-state-change",
            tab.active ? "bg-primary text-on-primary shadow-sm" : "bg-surface-container-lowest text-on-surface ring-1 ring-outline-variant hover:bg-surface-container-low",
          )}
        >
          {tab.label}
          {tab.count !== undefined && <span className={cn("type-label-sm tabular-nums", tab.active ? "text-on-primary/80" : "text-on-surface-variant")}>{tab.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** GET search form that keeps other params as hidden fields. */
export function SearchBar({ action, q, placeholder, keep }: { action: string; q?: string; placeholder: string; keep?: Record<string, string | undefined> }) {
  return (
    <form action={action} role="search" className="flex w-full max-w-md items-center gap-2">
      {Object.entries(keep ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
        <input name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} className={cn(fieldClass, "pl-9")} />
      </div>
      <button type="submit" className={buttonClass.secondary}>
        Search
      </button>
    </form>
  );
}

/** Page numbers to show: first, last, and a window around the current page, with "…" gaps. */
function pageList(page: number, pages: number): (number | "gap")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => keep.add(n));
  if (page >= pages - 2) [pages - 1, pages - 2, pages - 3].forEach((n) => keep.add(n));
  const nums = [...keep].filter((n) => n >= 1 && n <= pages).sort((x, y) => x - y);
  const out: (number | "gap")[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push("gap");
    out.push(n);
  });
  return out;
}

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  const box =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-full px-3 type-label-lg tabular-nums ring-1 ring-outline-variant motion-state-change";
  const idle = "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low";
  const off = "pointer-events-none bg-surface-container-lowest text-on-surface-variant/50";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={href(page - 1)} aria-label="Previous page" className={cn(box, idle)}>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span aria-hidden="true" className={cn(box, off)}>
          <ChevronLeft className="size-4" />
        </span>
      )}
      {pageList(page, pages).map((item, i) =>
        item === "gap" ? (
          <span key={`gap-${i}`} aria-hidden="true" className="px-1 type-label-lg text-on-surface-variant">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={href(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={cn(box, item === page ? "bg-primary text-on-primary shadow-sm ring-primary" : idle)}
          >
            {item}
          </Link>
        ),
      )}
      {page < pages ? (
        <Link href={href(page + 1)} aria-label="Next page" className={cn(box, idle)}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span aria-hidden="true" className={cn(box, off)}>
          <ChevronRight className="size-4" />
        </span>
      )}
    </nav>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <p className="type-title-md text-on-surface">{title}</p>
      {children && <p className="max-w-sm type-body-md text-on-surface-variant">{children}</p>}
    </div>
  );
}

/** Table shell (shadcn Table): horizontally scrollable on small screens. */
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-xl bg-card shadow-xs ring-1 ring-foreground/10">
      <ShadTable className="min-w-[640px]">
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            {head.map((h, i) => (
              <TableHead key={i} scope="col" className="h-11 px-4 type-label-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="[&_tr]:border-b [&_tr]:transition-colors [&_tr:hover]:bg-muted/40 [&_tr:last-child]:border-0">{children}</TableBody>
      </ShadTable>
    </div>
  );
}

export const td = "px-4 py-3 align-middle type-body-md text-on-surface";

export const dateTime = (d: Date) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(d);

export function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "" && v !== 1 && v !== "all") sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : "";
}
