"use client";

import Link from "next/link";

import { AGE_GROUPS, AGE_LABELS, CATEGORIES } from "@/modules/catalog/sample-toys";

import { BrandLogo } from "./brand-logo";
import { useStorefront } from "./storefront-provider";

const linkClass = "hover:text-light-primary";

export function SiteFooter() {
  const { filterByAge, filterByCategory } = useStorefront();

  return (
    <footer data-xmas-band="black" className="mt-gutter-xl border-t border-light-outline-variant bg-light-surface-container-lowest">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-gutter-md py-section md:grid-cols-12 lg:px-page-margin">
        <div className="flex flex-col gap-4 md:col-span-5">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <span className="font-headline text-title-lg text-light-on-surface">Graphene Toys</span>
          </div>
          <p className="max-w-sm font-body text-body-md text-pretty text-light-on-surface-variant">
            Thoughtful toys for every stage of childhood. Get age-matched gift ideas and new drop alerts.
          </p>
          {/* Newsletter sign-up isn't wired to a backend yet; submitting only clears the field. */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              event.currentTarget.reset();
            }}
            className="flex max-w-sm items-center gap-2"
          >
            <input
              type="email"
              required
              aria-label="Email address for newsletter"
              placeholder="parent@email.com"
              className="flex-1 rounded-full border border-light-outline-variant bg-light-surface-container-low px-4 py-2.5 font-body text-body-md text-light-on-surface outline-none placeholder:text-light-outline focus:border-light-primary"
            />
            <button
              type="submit"
              className="rounded-full bg-light-primary px-5 py-2.5 font-body text-label-lg text-light-on-primary transition-colors duration-[120ms] hover:bg-light-primary-container"
            >
              Join
            </button>
          </form>
        </div>

        <div className="flex flex-col gap-3 md:col-span-2">
          <h4 className="font-headline text-title-md text-light-on-surface">Shop by age</h4>
          <ul className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant">
            {AGE_GROUPS.map((age) => (
              <li key={age}>
                <Link href="/#featured-toys" onClick={() => filterByAge(age)} className={linkClass}>
                  {AGE_LABELS[age]} years
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3 md:col-span-3">
          <h4 className="font-headline text-title-md text-light-on-surface">Categories</h4>
          <ul className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant">
            {CATEGORIES.map((category) => (
              <li key={category}>
                <Link href="/#featured-toys" onClick={() => filterByCategory(category)} className={linkClass}>
                  {category}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3 md:col-span-2">
          <h4 className="font-headline text-title-md text-light-on-surface">Support</h4>
          <ul className="flex flex-col gap-2 font-body text-body-md text-light-on-surface-variant">
            {["Shipping & returns", "Safety standards", "Gift wrapping", "Contact us"].map((label) => (
              <li key={label}>
                <Link href="/gifts" className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 border-t border-light-outline-variant/40 px-gutter-md py-5 sm:flex-row lg:px-page-margin">
        <p className="font-body text-label-sm text-light-on-surface-variant">
          © 2026 Graphene Toys. All rights reserved.
        </p>
        <div className="flex items-center gap-6 font-body text-label-sm text-light-on-surface-variant">
          {["Privacy", "Terms", "Accessibility"].map((label) => (
            <Link key={label} href="/#top" className="hover:text-light-on-surface">
              {label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
