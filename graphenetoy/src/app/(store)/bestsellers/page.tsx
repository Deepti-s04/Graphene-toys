import type { Metadata } from "next";

import { BestsellersExperience } from "@/components/storefront/bestsellers-experience";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { AnnouncementBar, SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";

// /bestsellers: the falling-cards scene with the hanging ribbon, dressed for the shopper's
// local weather, then the ranked list. Static shell; everything lively runs in the browser.
// The list is the landing page's toys ranked by units sold, rating and review count (ADR-033),
// like the header menu; live stats load in the browser.

export const metadata: Metadata = {
  title: "Bestsellers · Graphene Toys",
  description: "The toys families keep coming back for, ranked by what sells most and what parents rate highest.",
};

export default function BestsellersPage() {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body">
        <AnnouncementBar />
        <SiteHeader current="bestsellers" />
        <main id="top" className="flex-1">
          <BestsellersExperience />
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}
