import { RotateCcw, ShieldCheck, Truck, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// Placeholder promise copy from the Stitch design. The shipping threshold, delivery time,
// certifications and exchange window must be confirmed by the owner before launch
// (RFC §17.1 items 5 and 6).
const PROMISES: { title: string; body: string; icon: LucideIcon; chip: string }[] = [
  {
    title: "Safety-tested materials",
    body: "Certified child-safe finishes, sustainably sourced woods, and BPA-free plastics.",
    icon: ShieldCheck,
    chip: "bg-emerald-600",
  },
  {
    title: "Fast delivery across India",
    body: "Free shipping over ₹999 with optional plastic-free gift wrapping at checkout.",
    icon: Truck,
    chip: "bg-sky-600",
  },
  {
    title: "Easy exchanges",
    body: "Easy exchanges if a gift isn't quite the right fit for their age or interest.",
    icon: RotateCcw,
    chip: "bg-rose-500",
  },
];

export function GiftPromise() {
  return (
    <section id="gift-promise" className="mx-auto max-w-7xl px-gutter-md py-section-lg lg:px-page-margin">
      <div className="grid grid-cols-1 gap-gutter-xl rounded-xl border border-sky-300/70 bg-linear-to-r from-emerald-50 via-sky-50 to-amber-50 p-8 md:grid-cols-3 lg:p-12">
        {PROMISES.map(({ title, body, icon: Icon, chip }) => (
          <div key={title} className="flex items-start gap-4">
            <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white", chip)}>
              <Icon className="size-[22px]" aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-title-md text-light-on-surface">{title}</h3>
              <p className="font-body text-body-md text-light-on-surface-variant">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
