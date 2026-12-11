import { Bot, Dices, Palette, PawPrint, Puzzle, Scooter, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const ITEMS: { label: string; icon: LucideIcon; color: string; motion: string }[] = [
  { label: "STEM & Robotics", icon: Bot, color: "text-light-primary", motion: "animate-bounce-gentle" },
  { label: "Wooden Blocks", icon: Puzzle, color: "text-light-secondary", motion: "animate-wiggle" },
  { label: "Cuddly Plush", icon: PawPrint, color: "text-light-tertiary", motion: "animate-bounce-gentle" },
  { label: "Family Board Games", icon: Dices, color: "text-light-primary", motion: "animate-wiggle" },
  { label: "Creative Art Studios", icon: Palette, color: "text-light-secondary", motion: "animate-bounce-gentle" },
  { label: "Outdoor Rides", icon: Scooter, color: "text-light-tertiary", motion: "animate-wiggle" },
];

// Animated play-world sliding bar. The track renders the items twice for a seamless loop.
export function PlayMarquee() {
  return (
    <div data-xmas-band="marquee" className="overflow-hidden border-y border-amber-300/80 bg-amber-50/80 py-4" aria-hidden="true">
      {/* Spacing sits on each item (not `gap`) so the -50% loop point lines up exactly. */}
      <div className="animate-marquee items-center">
        {[0, 1].map((copy) =>
          ITEMS.map(({ label, icon: Icon, color, motion }) => (
            <span
              key={`${copy}-${label}`}
              className="mr-10 inline-flex shrink-0 items-center gap-2 font-headline text-title-md text-light-on-surface"
            >
              <Icon className={cn("size-5", color, motion)} />
              {label}
            </span>
          )),
        )}
      </div>
    </div>
  );
}
