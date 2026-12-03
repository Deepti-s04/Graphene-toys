import Link from "next/link";
import { cn } from "@/lib/utils";
import { QuickSignIn } from "./quick-sign-in";

type Mode = "login" | "signup";

const TABS: { mode: Mode; href: string; label: string }[] = [
  { mode: "login", href: "/login", label: "Log In" },
  { mode: "signup", href: "/signup", label: "Sign Up" },
];

/**
 * The shared card for both auth screens (UI-spec.md §5). The Log In / Sign Up switch is
 * real navigation between routes, so each screen has its own URL and back button history.
 */
export function AuthCard({ mode, children }: { mode: Mode; children: React.ReactNode }) {
  return (
    <section className="w-full max-w-[670px] overflow-hidden rounded-[28px] border-2 border-border bg-card shadow-[0_8px_24px_-12px_rgb(10_37_64/0.12)]">
      <div className="border-b-2 border-border bg-cream-strong px-5 pt-8 pb-7 sm:px-6">
        <h1 className="font-heading text-[30px] leading-[1.1] tracking-[-0.01em] text-balance sm:text-[36px]">
          Ready to Play, Build &amp; Explore?
        </h1>
        <p className="mt-3 max-w-[570px] text-[14px] leading-[21px] text-foreground/80">
          Sign in with your Graphene Toys Play Club account to save favorite toys, manage
          kids&rsquo; age profiles, and track every gift-ready delivery.
        </p>
      </div>

      <div className="px-5 pt-6 pb-6 sm:px-6">
        <nav
          aria-label="Account"
          className="grid grid-cols-2 gap-1.5 rounded-full border border-border bg-cream-strong p-1.5"
        >
          {TABS.map((tab) => {
            const active = tab.mode === mode;
            return (
              <Link
                key={tab.mode}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                replace
                className={cn(
                  "flex h-11 items-center justify-center rounded-full font-heading text-[16px] transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground/85 hover:bg-cream",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-4">{children}</div>

        <div className="mt-5 flex items-center gap-3 text-[12.5px] text-muted-foreground">
          <span className="h-px flex-1 bg-border" aria-hidden />
          or quick sign in with
          <span className="h-px flex-1 bg-border" aria-hidden />
        </div>

        <QuickSignIn />

        <p className="mt-4 border-t border-border pt-4 text-center text-[12.5px] text-foreground/75">
          Parent-managed &amp; kid-safe · We never share your family&rsquo;s details.
        </p>
      </div>
    </section>
  );
}
