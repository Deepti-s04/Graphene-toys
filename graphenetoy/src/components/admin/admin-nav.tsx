"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  ChevronsUpDown,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Package,
  PackageSearch,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Ticket,
  X,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const GROUPS = [
  {
    label: "Overview",
    links: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true }],
  },
  {
    label: "Sell",
    links: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
      { href: "/admin/shipments", label: "Shipments", icon: Truck },
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/inventory", label: "Inventory", icon: PackageSearch },
      { href: "/admin/coupons", label: "Coupons", icon: Ticket },
      { href: "/admin/gift-packs", label: "Gift packs", icon: Gift },
    ],
  },
  {
    label: "Manage",
    links: [
      { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText },
      { href: "/admin/admins", label: "Admins", icon: ShieldCheck },
    ],
  },
] as const;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "A";

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5 px-2">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary type-label-lg font-bold text-primary-foreground shadow-sm">G</span>
      <span className="type-title-md leading-tight">
        Graphene <span className="text-primary">Admin</span>
      </span>
    </Link>
  );
}

export function AdminShell({ children, name, email, badges }: { children: React.ReactNode; name: string; email: string; badges: Record<string, number> }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav aria-label="Admin" className="flex flex-col gap-5">
      {GROUPS.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p className="px-3 pb-1 type-label-sm font-semibold tracking-wider text-muted-foreground uppercase">{group.label}</p>
          {group.links.map(({ href, label, icon: Icon, ...rest }) => {
            const active = "exact" in rest ? pathname === href : pathname.startsWith(href);
            const badge = badges[href];
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2 type-label-lg transition-colors",
                  active ? "bg-primary/10 font-semibold text-primary" : "text-foreground/80 hover:bg-muted hover:text-foreground",
                )}
              >
                {active && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-primary" />}
                <Icon className="size-[18px]" aria-hidden="true" />
                <span className="flex-1">{label}</span>
                {badge ? <span className="rounded-full bg-primary px-2 py-0.5 type-label-sm text-primary-foreground tabular-nums">{badge}</span> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="mt-auto border-t pt-4">
      <DropdownMenu>
        <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar>
            <AvatarFallback className="bg-primary/10 font-semibold text-primary">{initials(name)}</AvatarFallback>
          </Avatar>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate type-label-lg">{name}</span>
            <span className="truncate type-label-sm text-muted-foreground">{email}</span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-60">
          <DropdownMenuLabel>Signed in as {email}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => router.push("/")}>
            <Store aria-hidden="true" /> View store
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={async () => {
              await signOut();
              router.push("/login");
              router.refresh();
            }}
          >
            <LogOut aria-hidden="true" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-muted/30 text-foreground">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r bg-card p-4 lg:flex">
        <Brand />
        {nav}
        {footer}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b bg-card/95 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="rounded-lg p-2 hover:bg-muted">
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <Brand />
        </header>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-foreground/40" onClick={() => setOpen(false)} aria-hidden="true" />
            <div role="dialog" aria-modal="true" aria-label="Admin menu" className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 overflow-y-auto bg-card p-4 shadow-xl">
              <div className="flex items-center justify-between">
                <Brand />
                <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-2 hover:bg-muted">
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
