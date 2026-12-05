"use client";

import { CheckCircle2, PackageOpen, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";
import type { ToyDetails } from "@/modules/catalog/sample-toy-details";
import type { SampleToy } from "@/modules/catalog/sample-toys";

const STEP_COLORS = ["bg-light-primary", "bg-light-secondary", "bg-emerald-600"] as const;

type TabId = "guide" | "box" | "specs";

// Play Guide (only for toys with setup steps), What's in the Box, Safety & Specs.
export function ToyInfoTabs({ toy, details }: { toy: SampleToy; details: ToyDetails }) {
  const tabs: { id: TabId; label: string }[] = [
    ...(details.playSteps ? [{ id: "guide" as const, label: "Play Guide" }] : []),
    { id: "box", label: "What's in the Box" },
    { id: "specs", label: "Safety & Specs" },
  ];
  const [active, setActive] = useState<TabId>(tabs[0].id);

  return (
    <section
      aria-label="Toy details"
      className="rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm lg:p-7"
    >
      <div role="tablist" aria-label="Toy details" className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={active === tab.id}
            aria-controls={`panel-${tab.id}`}
            onClick={() => setActive(tab.id)}
            className={cn(
              "rounded-full px-4 py-2 font-body text-label-lg shadow-sm transition-[background-color,color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary active:scale-95",
              active === tab.id
                ? "bg-light-primary text-light-on-primary"
                : "bg-amber-50 text-light-on-surface hover:bg-amber-100",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        key={active}
        role="tabpanel"
        id={`panel-${active}`}
        aria-labelledby={`tab-${active}`}
        className="grid animate-pop-in grid-cols-1 items-center gap-6 pt-6 lg:grid-cols-2"
      >
        <div className="flex flex-col gap-3">
          {active === "guide" && details.playSteps ? (
            <>
              <h2 className="font-headline text-title-lg text-light-on-surface">3 easy steps to start playing</h2>
              <p className="max-w-prose font-body text-body-md text-light-on-surface-variant">
                Big, friendly picture instructions, so kids can follow along on their own or build side by side
                with you.
              </p>
              <ol className="flex flex-col gap-2.5">
                {details.playSteps.map((step, i) => (
                  <li
                    key={step}
                    style={{ animationDelay: `${i * 80}ms` }}
                    className="group flex animate-pop-in items-center gap-2.5 font-body text-body-md text-light-on-surface"
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full font-body text-label-sm text-white shadow-sm transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-12",
                        STEP_COLORS[i],
                      )}
                    >
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </>
          ) : null}

          {active === "box" ? (
            <>
              <h2 className="font-headline text-title-lg text-light-on-surface">What&apos;s in the box</h2>
              <ul className="flex flex-col gap-2">
                {details.inTheBox.map((item, i) => (
                  <li
                    key={item}
                    style={{ animationDelay: `${i * 60}ms` }}
                    className="flex animate-pop-in items-center gap-2.5 rounded-lg bg-light-surface-container-low px-3.5 py-2.5 font-body text-body-md text-light-on-surface shadow-sm transition-[translate,box-shadow] duration-200 hover:translate-x-1 hover:shadow-md"
                  >
                    <PackageOpen className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {active === "specs" ? (
            <>
              <h2 className="font-headline text-title-lg text-light-on-surface">Safety &amp; specs</h2>
              <dl className="grid grid-cols-2 gap-2">
                {details.specs.map((spec, i) => (
                  <div
                    key={spec.label}
                    style={{ animationDelay: `${i * 60}ms` }}
                    className="animate-pop-in rounded-lg bg-light-surface-container-low px-3.5 py-2.5 shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <dt className="font-body text-label-sm text-light-on-surface-variant">{spec.label}</dt>
                    <dd className="mt-0.5 font-body text-label-lg text-light-on-surface">{spec.value}</dd>
                  </div>
                ))}
              </dl>
              <ul className="flex flex-col gap-1.5">
                {details.safety.map((note) => (
                  <li key={note} className="flex items-center gap-2 font-body text-body-md text-light-on-surface">
                    <ShieldCheck className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    {note}
                  </li>
                ))}
                <li className="flex items-center gap-2 font-body text-body-md text-light-on-surface">
                  <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  Ages {toy.ageGroup.replace("-", "–")} recommended
                </li>
              </ul>
            </>
          ) : null}
        </div>

        <div className="relative aspect-[16/9] overflow-hidden rounded-xl border-4 border-amber-100 bg-amber-50 shadow-sm">
          <Image
            src={toy.image}
            alt=""
            fill
            sizes="(min-width: 1024px) 480px, 100vw"
            style={{ objectPosition: toy.imagePosition }}
            className="object-cover transition-transform duration-500 ease-out hover:scale-105"
          />
        </div>
      </div>
    </section>
  );
}
