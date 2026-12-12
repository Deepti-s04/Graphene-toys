import { ExternalLink } from "lucide-react";

import { cn } from "@/lib/utils";

// "Buy on Amazon" link for every product (owner request). Products have no stored Amazon
// listing yet, so this opens an Amazon India search for the toy's name in a new tab.
// It sits above a card's stretched link (relative z-10), so clicking it doesn't open the product.

export function amazonUrl(name: string) {
  return `https://www.amazon.in/s?k=${encodeURIComponent(name)}`;
}

export function BuyOnAmazon({
  name,
  size = "md",
  className,
}: {
  name: string;
  /** sm: 36px tall (bestseller cards), md: 40px (shop cards), lg: 48px (product page). */
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <a
      href={amazonUrl(name)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Buy ${name} on Amazon (opens in a new tab)`}
      className={cn(
        "group/amz relative z-10 inline-flex w-full items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-3 font-body font-semibold text-neutral-900 shadow-sm transition-[background-color,translate,box-shadow,scale] duration-200 ease-out hover:-translate-y-0.5 hover:border-neutral-400 hover:bg-neutral-50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 active:translate-y-0 active:scale-95",
        size === "sm" && "h-9 text-label-sm",
        size === "md" && "h-10 text-label-lg",
        size === "lg" && "h-12 px-5 text-label-lg",
        className,
      )}
    >
      Buy on Amazon
      <ExternalLink
        className="size-4 text-amber-600 transition-transform duration-200 group-hover/amz:translate-x-0.5 group-hover/amz:-translate-y-0.5"
        aria-hidden="true"
      />
    </a>
  );
}
