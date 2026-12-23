import "../christmas.css";

import type { Metadata } from "next";
import { Suspense } from "react";

import { BagDrawer, ActionToast } from "@/components/storefront/bag-drawer";
import { CollectionShowcase } from "@/components/storefront/browse-sections";
import { ChristmasDecor } from "@/components/storefront/christmas/christmas-decor";
import { ChristmasHeroBackdrop } from "@/components/storefront/christmas/christmas-hero-backdrop";
import { FeaturedToys } from "@/components/storefront/featured-toys";
import { Hero } from "@/components/storefront/hero";
import { PlayMarquee } from "@/components/storefront/play-marquee";
import { ReviewWheel } from "@/components/storefront/review-wheel";
import { SiteHeader } from "@/components/storefront/site-header";
import { ToyCategories } from "@/components/storefront/toy-categories";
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

export const metadata: Metadata = {
  title: "Graphene Toys · Toys for every age, delivered across India",
  description:
    "Shop RC cars, die-cast models, building blocks, plush, puzzles and art kits by age at Graphene Toys. Cash on delivery, free shipping from ₹999 and bulk discounts for return gifts.",
  alternates: { canonical: "/" },
};

/** A full-width band behind one section: its own background and a firm line above and below. */
function Band({ children, className, last }: { children: React.ReactNode; className?: string; last?: boolean }) {
  return (
    <div className={cn("relative border-t-[3px] border-light-outline/50", last && "border-b-[3px]", className)}>
      {children}
    </div>
  );
}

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
          <SiteHeader transparent />
          <main id="top" className="flex-1">
            <Hero backdrop={CHRISTMAS_THEME ? <ChristmasHeroBackdrop /> : undefined} />
            <Reveal>
              <PlayMarquee />
            </Reveal>
            {/* Sections sit on alternating bands, each closed by a firm border, so the page reads as
                clear chapters (ADR-047). */}
            <Band className="bg-light-surface">
              <Reveal>
                <FeaturedToys />
              </Reveal>
            </Band>
            {/* Navbar "Categories" scrolls here (ADR-035). */}
            <Band className="bg-amber-50 [background-image:radial-gradient(rgb(0_0_0/0.06)_1.2px,transparent_1.2px)] [background-size:20px_20px]">
              <Reveal>
                <Suspense fallback={<div className="mx-auto h-96 max-w-7xl" aria-hidden="true" />}>
                  <ToyCategories />
                </Suspense>
              </Reveal>
            </Band>
            <Band className="bg-light-surface">
              <Reveal>
                <CollectionShowcase />
              </Reveal>
            </Band>
            <Band className="bg-rose-50" last>
              <ReviewWheel />
            </Band>
          </main>
          <SiteFooter />
          <BagDrawer />
          <ActionToast />
        </div>
      </ScrollMotion>
    </StorefrontProvider>
  );
}
