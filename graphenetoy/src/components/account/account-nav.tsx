"use client";

import { CircleHelp, Gift, Headset, LogOut, Moon, Package, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { signOut } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const ITEMS = [
  { id: "my-account", label: "My account", icon: UserRound, color: "text-light-primary" },
  { id: "appearance", label: "Appearance", icon: Moon, color: "text-light-tertiary" },
  { id: "orders", label: "Manage orders", icon: Package, color: "text-light-primary" },
  { id: "gift-cards", label: "Gift cards", icon: Gift, color: "text-light-secondary" },
  { id: "help", label: "Help & FAQs", icon: CircleHelp, color: "text-emerald-600" },
  { id: "contact", label: "Contact us", icon: Headset, color: "text-light-primary" },
] as const;

// Sticky section nav: highlights the section in view, scrolls to a section on click.
export function AccountNav({ orderCount }: { orderCount: number }) {
  const router = useRouter();
  const [active, setActive] = useState<string>(ITEMS[0].id);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const sections = ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean) as HTMLElement[];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-120px 0px -55% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="Account sections"
      className="flex gap-1.5 overflow-x-auto rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-2 shadow-sm lg:sticky lg:top-28 lg:flex-col lg:overflow-visible lg:p-3"
    >
      {ITEMS.map(({ id, label, icon: Icon, color }) => {
        const isActive = active === id;
        return (
          <a
            key={id}
            href={`#${id}`}
            aria-current={isActive ? "true" : undefined}
            onClick={() => setActive(id)}
            className={cn(
              "group flex shrink-0 items-center gap-3 rounded-lg px-3.5 py-2.5 font-body text-label-lg transition-[background-color,color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary",
              isActive
                ? "bg-light-primary text-light-on-primary shadow-sm"
                : "text-light-on-surface hover:bg-light-surface-container-low hover:shadow-sm",
            )}
          >
            <Icon
              className={cn(
                "size-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110",
                isActive ? "text-light-on-primary" : color,
              )}
              aria-hidden="true"
            />
            <span className="flex-1 whitespace-nowrap">{label}</span>
            {id === "orders" && orderCount > 0 ? (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-body text-label-sm tabular-nums",
                  isActive ? "bg-white/20 text-light-on-primary" : "bg-amber-100 text-amber-900",
                )}
              >
                {orderCount}
              </span>
            ) : null}
            {id === "gift-cards" ? (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-body text-label-sm",
                  isActive ? "bg-white/20 text-light-on-primary" : "bg-light-surface-container text-light-on-surface-variant",
                )}
              >
                Soon
              </span>
            ) : null}
          </a>
        );
      })}

      <span aria-hidden="true" className="mx-2 hidden h-px bg-light-outline-variant lg:my-1.5 lg:block" />

      <button
        type="button"
        disabled={signingOut}
        onClick={async () => {
          setSigningOut(true);
          await signOut();
          router.push("/");
          router.refresh();
        }}
        className="group flex shrink-0 items-center gap-3 rounded-lg px-3.5 py-2.5 text-left font-body text-label-lg text-light-secondary transition-[background-color,translate] duration-200 ease-out hover:-translate-y-0.5 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary disabled:opacity-60"
      >
        <LogOut className="size-[18px] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
        {signingOut ? "Signing out…" : "Sign out"}
      </button>
    </nav>
  );
}
