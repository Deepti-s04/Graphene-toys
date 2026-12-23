import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { ShopProductCard, ShopProductCardSkeleton } from "@/components/shop/shop-product-card";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import { listProducts } from "@/modules/catalog/service";

// /new-arrivals: the newest published toys, newest first, with live prices and stock
// (catalog service, same cards as /shop). Linked from the landing hero's "New arrivals".

const PAGE_SIZE = 24;

export const metadata: Metadata = {
  title: "New arrivals · Graphene Toys",
  description: "The newest toys at Graphene Toys: fresh RC cars, models, blocks, plush and puzzles, with live prices and stock.",
  alternates: { canonical: "/new-arrivals" },
};

export default function NewArrivalsPage() {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-surface text-on-surface">
        <SiteHeader />
        <main className="mx-auto w-full max-w-page flex-1 px-page-margin-mobile pt-gutter-lg pb-section md:px-page-margin">
          <header className="mb-gutter-lg flex flex-wrap items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <nav aria-label="Breadcrumb" className="type-label-sm text-on-surface-variant">
                <Link href="/" className="hover:text-primary">
                  Home
                </Link>
                <span aria-hidden="true"> / </span>
                <span aria-current="page" className="text-on-surface">
                  New arrivals
                </span>
              </nav>
              <h1 className="type-headline-lg text-on-surface">New arrivals</h1>
              <p className="type-body-md text-on-surface-variant">Fresh on the shelf: the newest toys, newest first.</p>
            </div>
            <Link href="/shop?sort=newest" className="type-label-lg text-primary underline-offset-4 hover:underline">
              Filter in the shop
            </Link>
          </header>
          <Suspense fallback={<GridSkeleton />}>
            <NewArrivalsGrid />
          </Suspense>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}

async function NewArrivalsGrid() {
  // Live prices and stock: read at request time, never prerendered.
  await connection();
  const { items } = await listProducts({ page: 1, pageSize: PAGE_SIZE, sort: "newest" });
  if (items.length === 0) {
    return <p className="type-body-md text-on-surface-variant">No new toys yet. Check back soon.</p>;
  }
  return (
    <ul className="grid grid-cols-1 gap-x-gutter-lg gap-y-gutter-xl min-[540px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((product, i) => (
        <li key={product.id}>
          <ShopProductCard product={product} index={i} />
        </li>
      ))}
    </ul>
  );
}

function GridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading new arrivals" className="grid grid-cols-1 gap-x-gutter-lg gap-y-gutter-xl min-[540px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <ShopProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
