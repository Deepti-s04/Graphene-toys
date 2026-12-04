import Image from "next/image";
import Link from "next/link";

/**
 * Shared shell for /login and /signup: logo centred at the top, a narrow form column
 * centred in the remaining space, legal links at the bottom.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto] bg-background px-page-margin-mobile">
      <header className="flex justify-center pt-gutter-lg">
        <Link
          href="/"
          aria-label="Graphene Toys home"
          className="rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Image
            src="/brand/logo.png"
            alt="Graphene Toys"
            width={640}
            height={617}
            priority
            className="h-[88px] w-auto"
          />
        </Link>
      </header>

      <main className="flex items-center justify-center py-gutter-xl">
        <div className="w-full max-w-sm">{children}</div>
      </main>

      <footer className="flex justify-center pb-gutter-lg type-body-md">
        <Link href="/privacy" className="text-primary underline-offset-4 hover:underline">
          Privacy policy
        </Link>
      </footer>
    </div>
  );
}
