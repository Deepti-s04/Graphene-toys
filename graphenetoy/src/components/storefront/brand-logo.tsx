import Image from "next/image";

import { cn } from "@/lib/utils";

// The Graphene Toys logo (public/brand/graphene-toys-logo.jpg), shown in a round badge
// exactly as the Stitch design crops it. Do not replace the artwork.
export function BrandLogo({ size = "md", preload = false }: { size?: "sm" | "md"; preload?: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-light-primary/20 bg-light-surface-container-low",
        size === "md" ? "h-11 w-11" : "h-10 w-10",
      )}
    >
      <Image
        src="/brand/graphene-toys-logo.jpg"
        alt="Graphene Toys logo"
        width={88}
        height={88}
        preload={preload}
        className="h-full w-full scale-[1.18] object-cover"
      />
    </span>
  );
}
