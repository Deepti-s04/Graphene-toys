import { BagDrawer, ActionToast } from "@/components/storefront/bag-drawer";
import { CollectionShowcase, ShopByAge, ToyCategories } from "@/components/storefront/browse-sections";
import { FeaturedToys } from "@/components/storefront/featured-toys";
import { GiftPromise } from "@/components/storefront/gift-promise";
import { Hero } from "@/components/storefront/hero";
import { PlayMarquee } from "@/components/storefront/play-marquee";
import { ReviewWheel } from "@/components/storefront/review-wheel";
import { AnnouncementBar, SiteHeader } from "@/components/storefront/site-header";
import { SiteFooter } from "@/components/storefront/site-footer";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";

// Landing page, ported from the Stitch design (homepage.txt). Products are sample data
// until the catalog module is built (M2).
export default function HomePage() {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body">
        <AnnouncementBar />
        <SiteHeader />
        <main id="top" className="flex-1">
          <Hero />
          <PlayMarquee />
          <ShopByAge />
          <CollectionShowcase />
          <ReviewWheel />
          <ToyCategories />
          <FeaturedToys />
          <GiftPromise />
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}
