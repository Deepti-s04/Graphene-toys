import { BagDrawer, ActionToast } from "@/components/storefront/bag-drawer";
import {
  CollectionShowcase,
  ShopByAge,
  ToyCategories,
} from "@/components/storefront/browse-sections";
import { FeaturedToys } from "@/components/storefront/featured-toys";
import { GiftPromise } from "@/components/storefront/gift-promise";
import { Hero } from "@/components/storefront/hero";
import { PlayMarquee } from "@/components/storefront/play-marquee";
import { ReviewWheel } from "@/components/storefront/review-wheel";
import {
  AnnouncementBar,
  SiteHeader,
} from "@/components/storefront/site-header";
import { SiteFooter } from "@/components/storefront/site-footer";
import {
  Reveal,
  ScrollMotion,
  ScrollProgress,
} from "@/components/storefront/scroll-motion";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";

// Landing page, ported from the Stitch design (homepage.txt). Products are sample data
// until the catalog module is built (M2).
export default function HomePage() {
  return (
    <StorefrontProvider>
      <ScrollMotion>
        <ScrollProgress />
        <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body">
          <AnnouncementBar />
          <SiteHeader transparent />
          <main id="top" className="flex-1">
            <Hero />
            <Reveal>
              <PlayMarquee />
            </Reveal>
            <Reveal>
              <ShopByAge />
            </Reveal>
            <Reveal>
              <CollectionShowcase />
            </Reveal>
            <ReviewWheel />
            <Reveal>
              <ToyCategories />
            </Reveal>
            <Reveal>
              <FeaturedToys />
            </Reveal>
            <Reveal>
              <GiftPromise />
            </Reveal>
          </main>
          <SiteFooter />
          <BagDrawer />
          <ActionToast />
        </div>
      </ScrollMotion>
    </StorefrontProvider>
  );
}
