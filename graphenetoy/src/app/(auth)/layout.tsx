import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/**
 * Shell for /login and /signup (UI-spec.md §4): promo strip, brand header,
 * and a vertically centred card area on the cream page ground.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <p className="bg-brand-blue px-4 py-2 text-center text-[12.5px] leading-4 text-white">
        Graphene Play Club · Save wishlists, track toy boxes &amp; earn Play Points
      </p>

      <header className="border-b border-border bg-header">
        <div className="mx-auto flex h-[76px] w-full max-w-[960px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-0">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Image
              src="/brand/logo.png"
              alt=""
              width={44}
              height={44}
              priority
              className="size-11 rounded-full border-2 border-border bg-cream"
            />
            <span className="font-heading text-[20px] leading-none tracking-[-0.01em]">
              Graphene Toys
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-cream-strong px-4 text-[14px] transition-colors hover:bg-cream outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" aria-hidden />
            <span className="hidden sm:inline">Back to Toy Store</span>
            <span className="sm:hidden">Store</span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:py-[88px]">
        {children}
      </main>
    </div>
  );
}
