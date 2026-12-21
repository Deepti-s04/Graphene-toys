import type { Metadata } from "next";
import { Suspense } from "react";
import { Check } from "lucide-react";

import { CheckoutReview, type CheckoutAccount } from "@/components/checkout/checkout-review";
import { HideWhenInBag } from "@/components/checkout/hide-when-in-bag";
import { ShopProductCard, ShopProductCardSkeleton } from "@/components/shop/shop-product-card";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import { listAddresses } from "@/modules/addresses/service";
import { listGiftOptions } from "@/modules/gift-pack/service";
import { listProducts } from "@/modules/catalog/service";
import { getSession } from "@/server/authz";
import { isMapsConfigured } from "@/server/providers/google-maps";
import { isRazorpayConfigured } from "@/server/providers/razorpay";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Checkout · Graphene Toys",
  robots: { index: false, follow: false },
};

// /checkout: address → payment → review → place order (ADR-015, ADR-016). The order list
// is client-side (the bag is in the browser) but its prices, stock and totals come from
// the server. Sign-in is checked here (session read inside Suspense; never cached), and
// again by every checkout action. Below: toys to explore, read live from the catalog.

const STEPS = [
  { label: "Bag", state: "done" },
  { label: "Checkout", state: "current" },
  { label: "Confirmation", state: "next" },
] as const;

export default function CheckoutPage() {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-surface text-on-surface">
        <SiteHeader />
        <main className="mx-auto flex w-full max-w-page flex-1 flex-col gap-section px-page-margin-mobile pt-gutter-lg pb-section md:px-page-margin">
          <div className="flex flex-col gap-gutter-lg">
            <header className="flex flex-col gap-gutter-md">
              <ol aria-label="Checkout steps" className="flex flex-wrap items-center gap-1.5 type-label-sm sm:gap-2 sm:type-label-lg">
                {STEPS.map((step, i) => (
                  <li key={step.label} className="flex items-center gap-2">
                    {i > 0 && <span aria-hidden="true" className="h-px w-3 bg-outline-variant sm:w-10" />}
                    <span
                      aria-current={step.state === "current" ? "step" : undefined}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 sm:px-3",
                        step.state === "done" && "bg-tertiary/10 text-tertiary",
                        step.state === "current" && "bg-primary text-on-primary shadow-sm",
                        step.state === "next" && "text-on-surface-variant",
                      )}
                    >
                      {step.state === "done" ? (
                        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                      ) : (
                        <span className="tabular-nums">{i + 1}</span>
                      )}
                      {step.label}
                    </span>
                  </li>
                ))}
              </ol>
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="type-headline-lg text-on-surface">Checkout</h1>
                <p className="type-body-lg text-on-surface-variant">
                  Choose where to deliver, how to pay, and check your toys. Prices and stock are checked live.
                </p>
              </div>
            </header>

            <Suspense fallback={<CheckoutSkeleton />}>
              <CheckoutForShopper />
            </Suspense>
          </div>

          <Suspense fallback={<SuggestionsSkeleton />}>
            <Suggestions
              title="Little extras under ₹500"
              subtitle="Easy add-ons that make a gift feel complete."
              query={{ maxPrice: 50_000, sort: "price_desc" }}
            />
          </Suspense>
          <Suspense fallback={<SuggestionsSkeleton />}>
            <Suggestions
              title="More toys to explore"
              subtitle="Fresh in the shop. Add one without leaving this page."
              query={{ minPrice: 50_000, sort: "newest" }}
            />
          </Suspense>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}

/** Signed-in shopper's saved addresses, or the signed-out view. Private: read per request. */
async function CheckoutForShopper() {
  const session = await getSession();
  const account: CheckoutAccount = session
    ? {
        name: session.user.name,
        // Only a number proven by OTP is offered as a prefill (10 digits, no +91).
        phone: session.user.phoneNumberVerified ? (session.user.phoneNumber?.replace(/^\+91/, "") ?? null) : null,
        addresses: await listAddresses(session.user.id),
      }
    : null;
  const giftOptions = await listGiftOptions();
  return (
    <CheckoutReview
      account={account}
      mapsEnabled={isMapsConfigured()}
      onlinePaymentEnabled={isRazorpayConfigured()}
      giftOptions={giftOptions}
    />
  );
}

function CheckoutSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading checkout" className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-gutter-lg">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-lg bg-surface-container" />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-lg bg-surface-container" />
    </div>
  );
}

async function Suggestions({
  title,
  subtitle,
  query,
}: {
  title: string;
  subtitle: string;
  query: { minPrice?: number; maxPrice?: number; sort: "newest" | "price_desc" };
}) {
  // A few extra so the row stays full after hiding toys that are already in the bag.
  const { items } = await listProducts({ page: 1, pageSize: 12, inStock: true, ...query });
  if (items.length === 0) return null;

  return (
    <section aria-label={title} className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="type-headline-md text-on-surface">{title}</h2>
        <p className="type-body-md text-on-surface-variant">{subtitle}</p>
      </div>
      {/* Only the first 4 visible cards show; hidden ones aren't in the DOM, so they don't count. */}
      <ul className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md lg:grid-cols-4 [&>li:nth-child(n+5)]:hidden">
        {items.map((product, i) => (
          <HideWhenInBag key={product.id} variantId={product.variantId}>
            <li>
              <ShopProductCard product={product} index={i} />
            </li>
          </HideWhenInBag>
        ))}
      </ul>
    </section>
  );
}

function SuggestionsSkeleton() {
  return (
    <div className="flex flex-col gap-gutter-lg" aria-hidden="true">
      <div className="h-8 w-64 animate-pulse rounded-md bg-surface-container" />
      <div className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <ShopProductCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
