import "../christmas.css";

import { BagDrawer, ActionToast } from "@/components/storefront/bag-drawer";
import { CollectionShowcase } from "@/components/storefront/browse-sections";
import { ChristmasDecor } from "@/components/storefront/christmas/christmas-decor";
import { ChristmasHeroBackdrop } from "@/components/storefront/christmas/christmas-hero-backdrop";
import { FeaturedToys } from "@/components/storefront/featured-toys";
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
import { cn } from "@/lib/utils";

// Christmas test theme (ADR-031): the hero and navbar sit on a red paper-cut village (after the
// owner's reference), red/white/gold colours, lights, bells, snow, a tree and a gift cart, on
// this page only. Set to false to go back to the
// everyday look; see src/app/christmas.css for how to remove it completely.
const CHRISTMAS_THEME = true;

// Landing page, ported from the Stitch design (homepage.txt). Products are sample data
// until the catalog module is built (M2).
export default function HomePage() {
  return (
    <StorefrontProvider>
      <ScrollMotion>
        <ScrollProgress />
        <div
          className={cn(
            "flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body",
            CHRISTMAS_THEME && "theme-christmas",
          )}
        >
          {CHRISTMAS_THEME && <ChristmasDecor />}
          {/* Christmas: the navbar sits on the red sky like the reference; free shipping moves above the footer. */}
          {!CHRISTMAS_THEME && <AnnouncementBar />}
          <SiteHeader transparent />
          <main id="top" className="flex-1">
            <Hero backdrop={CHRISTMAS_THEME ? <ChristmasHeroBackdrop /> : undefined} />
            <Reveal>
              <PlayMarquee />
            </Reveal>
            <Reveal>
              <FeaturedToys />
            </Reveal>
            <Reveal>
              <CollectionShowcase />
            </Reveal>
            <ReviewWheel />
          </main>
          {CHRISTMAS_THEME && <AnnouncementBar />}
          <SiteFooter />
          <BagDrawer />
          <ActionToast />
        </div>
      </ScrollMotion>
    </StorefrontProvider>
  );
}
