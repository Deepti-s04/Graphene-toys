"use client";

import Image from "next/image";
import { useState } from "react";
import { Check, CheckCircle2, PackageOpen, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";

// Product details as tabs (the owner's design): Play guide, About this toy, What's in the
// box, Safety & specs. Tabs without data are left out. Arrow keys move between tabs.

export type DetailsTabsData = {
  name: string;
  image: { url: string; alt: string } | null;
  description: string;
  highlights: string[];
  playSteps: string[];
  boxContents: string[];
  specs: { label: string; value: string }[];
  safetyNotes: string[];
  ageLabel: string;
};

type TabId = "guide" | "about" | "box" | "specs";

const STEP_COLORS = ["bg-primary", "bg-secondary", "bg-tertiary", "bg-amber-500", "bg-sky-500"] as const;

export function ProductDetailsTabs({ data }: { data: DetailsTabsData }) {
  const tabs: { id: TabId; label: string }[] = [
    ...(data.playSteps.length ? [{ id: "guide" as const, label: "Play guide" }] : []),
    { id: "about", label: "About this toy" },
    ...(data.boxContents.length ? [{ id: "box" as const, label: "What's in the box" }] : []),
    { id: "specs", label: "Safety & specs" },
  ];
  const [active, setActive] = useState<TabId>(tabs[0].id);

  function onKeyDown(event: React.KeyboardEvent) {
    const i = tabs.findIndex((tab) => tab.id === active);
    const next = event.key === "ArrowRight" ? i + 1 : event.key === "ArrowLeft" ? i - 1 : null;
    if (next === null) return;
    event.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    setActive(tab.id);
    document.getElementById(`details-tab-${tab.id}`)?.focus();
  }

  return (
    <section
      aria-labelledby="details-heading"
      className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm sm:p-gutter-lg lg:p-7"
    >
      <h2 id="details-heading" className="sr-only">
        Product details
      </h2>
      <div
        role="tablist"
        aria-label="Product details"
        onKeyDown={onKeyDown}
        className="-mx-1 flex gap-2 overflow-x-auto border-b border-outline-variant px-1 pb-gutter-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`details-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls={`details-panel-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => setActive(tab.id)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 type-label-lg shadow-sm motion-state-change hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95",
              active === tab.id ? "bg-primary text-on-primary" : "bg-amber-50 text-on-surface hover:bg-amber-100",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        key={active}
        role="tabpanel"
        id={`details-panel-${active}`}
        aria-labelledby={`details-tab-${active}`}
        className="grid animate-pop-in grid-cols-1 items-center gap-gutter-lg pt-gutter-lg lg:grid-cols-2"
      >
        <div className="flex flex-col gap-gutter-sm">
          {active === "guide" && (
            <>
              <h3 className="type-title-lg text-on-surface">
                {data.playSteps.length} easy step{data.playSteps.length === 1 ? "" : "s"} to start playing
              </h3>
              <p className="max-w-prose type-body-md text-on-surface-variant">
                Big, friendly picture instructions, so kids can follow along on their own or build side by side with you.
              </p>
              <ol className="flex flex-col gap-2.5">
                {data.playSteps.map((step, i) => (
                  <li
                    key={step}
                    style={{ animationDelay: `${i * 80}ms` }}
                    className="group flex animate-pop-in items-center gap-2.5 type-body-md text-on-surface"
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full type-label-sm text-white shadow-sm transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-12",
                        STEP_COLORS[i % STEP_COLORS.length],
                      )}
                    >
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </>
          )}

          {active === "about" && (
            <>
              <h3 className="type-title-lg text-on-surface">About this toy</h3>
              <p className="max-w-prose type-body-md text-pretty text-on-surface-variant">{data.description}</p>
              {data.highlights.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {data.highlights.map((highlight, i) => (
                    <li
                      key={highlight}
                      style={{ animationDelay: `${i * 60}ms` }}
                      className="flex animate-pop-in items-center gap-2.5 type-body-md text-on-surface"
                    >
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-tertiary text-white">
                        <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                      </span>
                      {highlight}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {active === "box" && (
            <>
              <h3 className="type-title-lg text-on-surface">What&apos;s in the box</h3>
              <ul className="flex flex-col gap-2">
                {data.boxContents.map((item, i) => (
                  <li
                    key={item}
                    style={{ animationDelay: `${i * 60}ms` }}
                    className="flex animate-pop-in items-center gap-2.5 rounded-lg bg-surface-container-low px-3.5 py-2.5 type-body-md text-on-surface shadow-sm motion-state-change hover:translate-x-1 hover:shadow-md"
                  >
                    <PackageOpen className="size-4 shrink-0 text-amber-600" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </>
          )}

          {active === "specs" && (
            <>
              <h3 className="type-title-lg text-on-surface">Safety &amp; specs</h3>
              <dl className="grid grid-cols-2 gap-2">
                {data.specs.map((spec, i) => (
                  <div
                    key={spec.label}
                    style={{ animationDelay: `${i * 60}ms` }}
                    className="animate-pop-in rounded-lg bg-surface-container-low px-3.5 py-2.5 shadow-sm motion-state-change hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <dt className="type-label-sm text-on-surface-variant">{spec.label}</dt>
                    <dd className="mt-0.5 type-label-lg text-on-surface">{spec.value}</dd>
                  </div>
                ))}
              </dl>
              <ul className="flex flex-col gap-1.5">
                {data.safetyNotes.map((note) => (
                  <li key={note} className="flex items-center gap-2 type-body-md text-on-surface">
                    <ShieldCheck className="size-4 shrink-0 text-tertiary" aria-hidden="true" />
                    {note}
                  </li>
                ))}
                <li className="flex items-center gap-2 type-body-md text-on-surface">
                  <CheckCircle2 className="size-4 shrink-0 text-tertiary" aria-hidden="true" />
                  {data.ageLabel} recommended
                </li>
              </ul>
            </>
          )}
        </div>

        {data.image && (
          <div className="relative aspect-video overflow-hidden rounded-xl border-4 border-amber-100 bg-amber-50 shadow-sm">
            <Image
              src={data.image.url}
              alt=""
              fill
              sizes="(min-width: 1024px) 520px, 100vw"
              className="object-cover transition-transform duration-500 ease-out hover:scale-105"
            />
          </div>
        )}
      </div>
    </section>
  );
}
