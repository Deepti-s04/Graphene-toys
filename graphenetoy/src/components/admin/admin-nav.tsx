"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, Menu, MessageSquareText, Package, PackageSearch, ShoppingBag, Store, Ticket, X } from "lucide-react";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/inventory", label: "Inventory", icon: PackageSearch },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText },
] as const;

export function AdminShell({ children, name, badges }: { children: React.ReactNode; name: string; badges: Record<string, number> }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      {LINKS.map(({ href, label, icon: Icon, ...rest }) => {
        const active = "exact" in rest ? pathname === href : pathname.startsWith(href);
        const badge = badges[href];
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 type-label-lg motion-state-change",
              active ? "bg-primary text-on-primary shadow-sm" : "text-on-surface hover:bg-surface-container",
            )}
          >
            <Icon className="size-[18px]" aria-hidden="true" />
            <span className="flex-1">{label}</span>
            {badge ? (
              <span className={cn("rounded-full px-2 py-0.5 type-label-sm tabular-nums", active ? "bg-on-primary/20" : "bg-secondary text-on-secondary")}>{badge}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="mt-auto flex flex-col gap-2 border-t border-outline-variant pt-4">
      <Link href="/" className="flex items-center gap-3 rounded-lg px-3 py-2 type-label-lg text-on-surface-variant hover:bg-surface-container">
        <Store className="size-[18px]" aria-hidden="true" /> View store
      </Link>
      <p className="truncate px-3 type-label-sm text-on-surface-variant">Signed in as {name}</p>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface text-on-surface">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r border-outline-variant bg-surface-container-lowest p-4 lg:flex">
        <Link href="/admin" className="px-3 type-title-lg">
          Graphene <span className="text-primary">Admin</span>
        </Link>
        {nav}
        {footer}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-outline-variant bg-surface-container-lowest/95 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="rounded-lg p-2 hover:bg-surface-container">
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <span className="type-title-md">
            Graphene <span className="text-primary">Admin</span>
          </span>
        </header>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-on-surface/40" onClick={() => setOpen(false)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-label="Admin menu" className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 bg-surface-container-lowest p-4 shadow-ambient">
              <div className="flex items-center justify-between px-3">
                <span className="type-title-lg">
                  Graphene <span className="text-primary">Admin</span>
                </span>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-2 hover:bg-surface-container">
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>
              {nav}
              {footer}
            </div>
          </div>
        )}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-gutter-lg p-4 pb-section sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
