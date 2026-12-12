"use client";

import { ArrowRight, Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";

import { formatInr } from "@/lib/money";
import { cn } from "@/lib/utils";
import { AGE_LABELS, SAMPLE_TOYS, SITE_IMAGES, type AgeGroup, type SampleToy } from "@/modules/catalog/sample-toys";
import { BULK_TIERS, GIFT_OCCASIONS } from "@/modules/gifting/bulk";

import { BestsellerPodium } from "./bestseller-podium";
import { useBestsellers } from "./use-bestsellers";
import { TierLadder } from "./gifts-experience";

// Desktop header mega menus for Shop all, Ages, Categories and Bestsellers. Opened by
// hovering (or keyboard-focusing) the nav item. The panel is only as tall as its content, with a
// shadow edge over the dimmed, blurred page; moving the pointer off it onto the page closes it.
// It unrolls top to bottom, then its tiles slide in left to right (keyframes `mega-drop` /
// `mega-item` in globals.css).
// Links go to /shop with the same URL filters the shop page reads (ADR-014).

export type MegaMenuId = "shop" | "ages" | "categories" | "bestsellers" | "gifts";

type Tile = { href: string; title: string; caption: string; image: string; imagePosition?: string; rating?: string };

type MegaMenu = {
  title: string;
  blurb: string;
  cta: { href: string; label: string };
  tiles: Tile[];
  /** "podium": top three on a podium (bestseller-podium.tsx), the rest as tiles.
   *  "gifts": the bulk-discount ladder, then the occasion tiles. */
  layout?: "grid" | "podium" | "gifts";
};

const AGE_TITLES: Record<AgeGroup, string> = {
  "0-2": "Little Hands",
  "3-5": "Mini Makers",
  "6-8": "Curious Explorers",
  "9-12": "Young Builders",
  "13+": "Big Kid Lab",
};

// Catalogue categories (slugs match prisma/seed.ts). Photos are the closest landing-page
// artwork until categories get their own images.
const CATEGORY_TILES: Tile[] = [
  { href: "/shop?category=educational-toys", title: "Educational Toys", caption: "STEM kits & puzzles", image: "/images/toys/circuit-kit.jpg" },
  { href: "/shop?category=remote-control-toys", title: "Remote Control", caption: "RC cars, bots & drones", image: "/images/toys/robot.jpg" },
  { href: "/shop?category=board-games", title: "Board Games", caption: "Family strategy nights", image: "/images/toys/ludo.jpg" },
  { href: "/shop?category=soft-toys", title: "Soft Toys", caption: "Washable plush pals", image: "/images/toys/fox-plush.jpg" },
  { href: "/shop?category=outdoor-toys", title: "Outdoor Toys", caption: "Backyard & park play", image: "/images/toys/balance-bike.jpg" },
  { href: "/shop?category=building-blocks", title: "Building Blocks", caption: "Bricks, tiles & tracks", image: "/images/toys/train-track.jpg" },
  { href: "/shop?category=arts-and-crafts", title: "Arts & Crafts", caption: "Colour, clay & DIY", image: "/images/toys/pastels.jpg" },
  { href: "/shop?category=baby-and-toddler", title: "Baby & Toddler", caption: "Gentle first toys", image: "/images/toys/soft-blocks.jpg" },
];

/** Bestseller tiles; the order comes from live sales, ratings and reviews (ADR-033). */
function bestsellerTile(toy: SampleToy): Tile {
  return {
    href: `/shop/${toy.id}`,
    title: toy.name,
    caption: formatInr(toy.pricePaise),
    image: toy.image,
    imagePosition: toy.imagePosition,
    rating: toy.rating,
  };
}

export const MEGA_MENUS: Record<MegaMenuId, MegaMenu> = {
  shop: {
    title: "Shop all toys",
    blurb: "Every toy in the store, with live prices and stock. Start with a quick pick.",
    cta: { href: "/shop", label: "Browse every toy" },
    tiles: [
      { href: "/new-arrivals", title: "New arrivals", caption: "Just landed on the shelf", image: "/images/toys/robot.jpg" },
      { href: "/shop?inStock=true", title: "Ready to ship", caption: "In stock right now", image: "/images/toys/train-track.jpg" },
      { href: "/shop?price=under-500", title: "Under ₹500", caption: "Pocket-money treats", image: "/images/toys/pastels.jpg" },
      { href: "/shop?price=500-1000", title: "Gifts ₹500–₹1,000", caption: "Birthday-party sweet spot", image: "/images/toys/alphabet-blocks.jpg" },
    ],
  },
  ages: {
    title: "Shop by age",
    blurb: "Toys matched to each stage, from first grasps to big-kid builds.",
    cta: { href: "/shop", label: "All ages" },
    tiles: (Object.keys(AGE_TITLES) as AgeGroup[]).map((age) => ({
      href: `/shop?age=${encodeURIComponent(age)}`,
      title: AGE_TITLES[age],
      caption: `Ages ${AGE_LABELS[age]}`,
      image: SITE_IMAGES.ages[age],
    })),
  },
  categories: {
    title: "Categories",
    blurb: "Eight play worlds. Pick one to see every toy in it.",
    cta: { href: "/shop", label: "See all categories" },
    tiles: CATEGORY_TILES,
  },
  bestsellers: {
    title: "Bestsellers",
    blurb: "The toys families keep coming back for.",
    cta: { href: "/bestsellers", label: "Open the bestsellers page" },
    layout: "podium",
    // Filled in MegaMenuPanel from useBestsellers(), so the order is live.
    tiles: SAMPLE_TOYS.map(bestsellerTile),
  },
  gifts: {
    title: "Gifts & bulk orders",
    blurb: `Return gifts, class sets and festive hampers. Order 10 or more of a toy and save up to ${BULK_TIERS[BULK_TIERS.length - 1].percentOff}%, with free extras.`,
    cta: { href: "/gifts", label: "Build a gift quote" },
    layout: "gifts",
    tiles: GIFT_OCCASIONS.map((o) => ({
      href: "/gifts#quote",
      title: `${o.emoji} ${o.title}`,
      caption: o.caption,
      image: o.image,
    })),
  },
};

/** Delay before the first tile, so tiles start once the panel has mostly unrolled. */
const TILE_START_MS = 260;
const TILE_STEP_MS = 70;

export function MegaMenuPanel({
  id,
  closing,
  top,
  onNavigate,
  onEmptyHover,
}: {
  id: MegaMenuId;
  /** Plays the roll-up before the panel unmounts. */
  closing: boolean;
  /** Viewport y of the header's bottom edge: the panel fills from there to the screen bottom. */
  top: number;
  onNavigate: () => void;
  /** Pointer moved onto empty panel space (not the menu's content): the header closes it. */
  onEmptyHover: () => void;
}) {
  const bestsellers = useBestsellers();
  const base = MEGA_MENUS[id];
  const menu = id === "bestsellers" ? { ...base, tiles: bestsellers.map(bestsellerTile) } : base;
  const columns = menu.tiles.length >= 8 ? "lg:grid-cols-4" : menu.tiles.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4";
  const itemStyle = (i: number) => ({ animationDelay: `${TILE_START_MS + i * TILE_STEP_MS}ms` });
  const itemClass = "motion-safe:animate-[mega-item_900ms_cubic-bezier(0.075,0.82,0.165,1)_both]";

  return (
    <>
      {/* Page below the panel: dimmed and blurred. Portalled to <body> because the header's own
          backdrop blur would stop this one from seeing the page. Moving the pointer onto it (out
          of the panel) rolls the menu up. */}
      {createPortal(
        <div
          aria-hidden="true"
          style={{ top: Math.max(top, 0) }}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") onEmptyHover();
          }}
          className={cn(
            "fixed inset-x-0 bottom-0 z-20 hidden bg-black/25 backdrop-blur-[3px] lg:block",
            closing
              ? "motion-safe:animate-[mega-fade-out_260ms_ease-in_both]"
              : "motion-safe:animate-[mega-fade-in_300ms_ease-out_both]",
          )}
        />,
        document.body,
      )}
      <div
        id={`mega-${id}`}
        role="region"
        aria-label={menu.title}
        // Only as tall as its content (scrolls if taller than the screen), ending in a soft shadow
        // edge over the blurred page. One step darker than the page (surface → surface-container-low).
        style={{ maxHeight: `calc(100dvh - ${Math.max(top, 0)}px)` }}
        className={cn(
          "absolute inset-x-0 top-full z-10 overflow-y-auto overscroll-contain rounded-b-2xl border-y border-light-outline-variant/60 bg-light-surface-container-low shadow-[0_22px_44px_-10px_rgb(0_0_0/0.35),0_4px_10px_-4px_rgb(0_0_0/0.15)]",
          closing
            ? "motion-safe:animate-[mega-lift_260ms_cubic-bezier(0.6,0,0.4,1)_both]"
            : "motion-safe:animate-[mega-drop_500ms_cubic-bezier(0.6,0,0.4,1)_both]",
        )}
      >
        {/* key: switching menus replays the left-to-right tile entrance. */}
        <div key={id} className="mx-auto grid max-w-7xl grid-cols-[minmax(0,15rem)_1fr] gap-gutter-xl px-gutter-md py-gutter-xl lg:px-page-margin">
          <div style={itemStyle(0)} className={cn("flex flex-col gap-3", itemClass)}>
            <h2 className="font-headline text-headline-md text-light-on-surface">{menu.title}</h2>
            <p className="font-body text-body-md text-pretty text-light-on-surface-variant">{menu.blurb}</p>
            <Link
              href={menu.cta.href}
              onClick={onNavigate}
              className="xmas-cta group mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-light-primary px-4 py-2 font-body text-label-lg text-light-on-primary shadow-sm transition-[background-color,translate] duration-200 hover:-translate-y-0.5 hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              {menu.cta.label}
              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>

          {menu.layout === "gifts" ? (
            // Discount ladder rises step by step, then the occasions slide in left to right.
            <div className="flex min-w-0 flex-col gap-gutter-lg">
              <div style={itemStyle(1)} className={itemClass}>
                <p className="mb-2 font-mono text-mono-md text-light-on-surface-variant">Bulk discounts, per toy</p>
                <TierLadder compact />
              </div>
              <ul className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
                {menu.tiles.map((tile, i) => (
                  <li key={tile.title} style={itemStyle(i + 2)} className={itemClass}>
                    <TileLink tile={tile} onNavigate={onNavigate} />
                  </li>
                ))}
              </ul>
            </div>
          ) : menu.layout === "podium" ? (
            // Top three on a podium, then the rest as ordinary tiles, sliding in left to right.
            <div className="flex min-w-0 flex-col gap-gutter-lg">
              <div style={itemStyle(1)} className={itemClass}>
                <BestsellerPodium toys={bestsellers.slice(0, 3)} onNavigate={onNavigate} />
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <p style={itemStyle(2)} className={cn("font-mono text-mono-md text-light-on-surface-variant", itemClass)}>
                  More bestsellers
                </p>
                <ul className="grid grid-cols-3 gap-gutter-md lg:grid-cols-5">
                  {menu.tiles.slice(3).map((tile, i) => (
                    <li key={tile.href} style={itemStyle(i + 3)} className={itemClass}>
                      <TileLink tile={tile} onNavigate={onNavigate} />
                    </li>
                  ))}
                </ul>
              </div>
            </div>        ) : (
            <ul className={cn("grid grid-cols-3 gap-gutter-md", columns)}>
              {menu.tiles.map((tile, i) => (
                <li key={tile.href} style={itemStyle(i + 1)} className={itemClass}>
                  <TileLink tile={tile} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

function TileLink({ tile, onNavigate }: { tile: Tile; onNavigate: () => void }) {
  return (
    <Link
      href={tile.href}
      onClick={onNavigate}
      className="group flex flex-col gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-4"
    >
      <span className="relative block aspect-[16/10] overflow-hidden rounded-md bg-light-surface-container">
        <Image
          src={tile.image}
          alt=""
          fill
          sizes="(min-width: 1280px) 220px, 18vw"
          style={{ objectPosition: tile.imagePosition }}
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
      </span>
      <span className="font-headline text-label-lg text-light-on-surface uppercase tracking-wide transition-colors duration-200 group-hover:text-light-primary">
        {tile.title}
      </span>
      <span className="-mt-1 flex items-center gap-2 font-body text-label-sm text-light-on-surface-variant">
        {tile.caption}
        {tile.rating && (
          <span className="inline-flex items-center gap-0.5 text-amber-700">
            <Star className="size-3 fill-current" aria-hidden="true" />
            {tile.rating}
          </span>
        )}
      </span>
    </Link>
  );
}
