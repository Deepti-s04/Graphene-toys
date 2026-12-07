import type { Metadata } from "next";

import { GiftsExperience } from "@/components/storefront/gifts-experience";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { AnnouncementBar, SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";

// /gifts: return gifts and bulk orders with tiered discounts and offers (preview prices,
// src/modules/gifting/bulk.ts). Static shell; the quote builder runs in the browser.

export const metadata: Metadata = {
  title: "Return gifts & bulk orders · Graphene Toys",
  description: "Bulk discounts and exclusive offers on return gifts, class sets and festive hampers.",
};

export default function GiftsPage() {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body">
        <AnnouncementBar />
        <SiteHeader current="gifts" />
        <main id="top" className="flex-1">
          <GiftsExperience />
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}
