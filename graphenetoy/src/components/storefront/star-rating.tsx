import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

// Five stars filled to the exact rating (4.6 fills four and 60% of the fifth).
export function StarRating({ rating, className }: { rating: number; className?: string }) {
  return (
    <span role="img" aria-label={`Rated ${rating} out of 5`} className={cn("inline-flex gap-0.5", className)}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, rating - i));
        return (
          <span key={i} className="relative inline-block size-4">
            <Star className="absolute inset-0 size-4 text-amber-400" aria-hidden="true" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden="true" />
            </span>
          </span>
        );
      })}
    </span>
  );
}
