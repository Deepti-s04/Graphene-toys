import { ArrowLeft, ArrowRight, Star } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { AnnouncementBar, SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import { ToyGallery } from "@/components/storefront/toy-gallery";
import { ToyInfoTabs } from "@/components/storefront/toy-info-tabs";
import { StarRating } from "@/components/storefront/star-rating";
import { ToyPurchase } from "@/components/storefront/toy-purchase";
import { formatInr } from "@/lib/money";
import { reviewsForToy } from "@/modules/catalog/sample-reviews";
import { detailsForToy } from "@/modules/catalog/sample-toy-details";
import { AGE_LABELS, SAMPLE_TOYS } from "@/modules/catalog/sample-toys";

// Toy detail page (layout from the owner's Stitch design), built from sample data until
// the catalog module reads PostgreSQL (M2).

const AVATAR_TINTS = ["bg-sky-500", "bg-rose-400", "bg-emerald-500"] as const;

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function generateStaticParams() {
  return SAMPLE_TOYS.map((toy) => ({ id: toy.id }));
}

export async function generateMetadata({ params }: PageProps<"/toys/[id]">): Promise<Metadata> {
  const { id } = await params;
  const toy = SAMPLE_TOYS.find((t) => t.id === id);
  return toy ? { title: `${toy.name} · Graphene Toys`, description: toy.description } : {};
}

export default async function ToyPage({ params }: PageProps<"/toys/[id]">) {
  const { id } = await params;
  const toy = SAMPLE_TOYS.find((t) => t.id === id);
  if (!toy) notFound();

  const reviews = reviewsForToy(toy.id);
  const details = detailsForToy(toy.id);
  const moreToys = SAMPLE_TOYS.filter((t) => t.id !== toy.id).slice(0, 4);

  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-light-surface text-light-on-surface font-body">
        <AnnouncementBar showKidTested={false} />
        <SiteHeader />
        <main id="top" className="mx-auto w-full max-w-6xl flex-1 px-gutter-md pt-gutter-lg pb-section-lg lg:px-page-margin">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-4">
            <Link
              href="/#bestsellers"
              className="group inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-1.5 font-body text-label-lg text-light-on-surface shadow-sm transition-[translate,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-1" aria-hidden="true" />
              Back to all toys
            </Link>
            <ol className="flex items-center gap-2 font-body text-label-sm text-light-on-surface-variant">
              <li>
                <Link href="/#toy-categories" className="hover:text-light-primary">
                  {toy.category}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-light-on-surface">
                {toy.name}
              </li>
            </ol>
          </nav>

          {/* Gallery + buy box */}
          <div key={toy.id} className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5">
              <ToyGallery toy={toy} />
            </div>

            <div className="flex flex-col items-start gap-4 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-mono-md text-emerald-800 shadow-sm">
                  Ages {AGE_LABELS[toy.ageGroup]}
                </span>
                <span className="rounded-full bg-sky-100 px-3 py-1 font-body text-label-sm text-light-primary shadow-sm">
                  {toy.category}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h1 className="font-headline text-headline-lg-mobile text-balance md:text-headline-lg">{toy.name}</h1>
                <a
                  href="#reviews"
                  className="group inline-flex w-fit items-center gap-2 font-body text-label-lg text-light-on-surface transition-colors hover:text-light-primary"
                >
                  <span>{toy.rating}</span>
                  <StarRating rating={Number(toy.rating)} className="transition-transform duration-200 group-hover:scale-105" />
                  <span className="text-light-primary underline-offset-2 group-hover:underline">
                    {toy.reviews} ratings
                  </span>
                </a>
              </div>

              <p className="flex items-baseline gap-3">
                <span className="font-mono text-headline-md text-light-primary tabular-nums">
                  {formatInr(toy.pricePaise)}
                </span>
                <span className="font-body text-label-sm text-emerald-700">Ships in a gift-ready box</span>
              </p>

              <p className="max-w-prose font-body text-body-md text-pretty text-light-on-surface-variant">
                {toy.description}
              </p>

              <ToyPurchase toyId={toy.id} pricePaise={toy.pricePaise} />
            </div>
          </div>

          {/* Play guide / box / specs */}
          <div className="mt-gutter-xl lg:mt-section">
            <ToyInfoTabs key={toy.id} toy={toy} details={details} />
          </div>

          {/* Reviews */}
          {reviews.length > 0 ? (
            <section id="reviews" aria-label="Loved by families" className="mt-gutter-xl scroll-mt-28 lg:mt-section">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h2 className="font-headline text-headline-md">Loved by families</h2>
                <p className="inline-flex items-center gap-2 font-body text-label-lg text-light-on-surface">
                  <StarRating rating={Number(toy.rating)} />
                  {toy.rating} out of 5
                </p>
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {reviews.map((review, i) => (
                  <li key={review.id}>
                    <figure className="flex h-full flex-col gap-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 shadow-sm transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-1 hover:shadow-card-hover">
                      <div className="flex gap-0.5 text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                        {Array.from({ length: 5 }, (_, s) => (
                          <Star key={s} className={`size-4 ${s < review.rating ? "fill-current" : "opacity-30"}`} aria-hidden="true" />
                        ))}
                      </div>
                      <blockquote className="flex-1 font-body text-body-md text-light-on-surface">“{review.quote}”</blockquote>
                      <figcaption className="flex items-center gap-2.5 border-t border-light-outline-variant pt-3">
                        <span
                          aria-hidden="true"
                          className={`flex size-8 shrink-0 items-center justify-center rounded-full font-body text-label-sm text-white shadow-sm ring-2 ring-white ${AVATAR_TINTS[i % AVATAR_TINTS.length]}`}
                        >
                          {initials(review.parent)}
                        </span>
                        <span>
                          <span className="block font-body text-label-lg text-light-on-surface">{review.parent}</span>
                          <span className="block font-body text-label-sm text-light-on-surface-variant">
                            Parent of a {review.childAge}-year-old · {review.city}
                          </span>
                        </span>
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* More toys */}
          <section aria-label="More toys to explore" className="mt-gutter-xl lg:mt-section">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-headline text-headline-md">More toys to explore</h2>
              <Link
                href="/#featured-toys"
                className="group inline-flex items-center gap-1.5 font-body text-label-lg text-light-primary"
              >
                See all {SAMPLE_TOYS.length} toys
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              {moreToys.map((other) => (
                <li key={other.id}>
                  <Link
                    href={`/toys/${other.id}`}
                    className="group flex h-full flex-col gap-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-3 shadow-sm transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-1.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary "
                  >
                    <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-light-surface-container">
                      <Image
                        src={other.image}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 240px, 45vw"
                        style={{ objectPosition: other.imagePosition }}
                        className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                    </span>
                    <span className="font-mono text-mono-md text-emerald-700">Ages {AGE_LABELS[other.ageGroup]}</span>
                    <span className="font-headline text-label-lg text-light-on-surface">{other.name}</span>
                    <span className="mt-auto flex items-center justify-between border-t border-light-outline-variant pt-2.5">
                      <span className="font-mono text-mono-md tabular-nums">{formatInr(other.pricePaise)}</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-light-primary px-3 py-1 font-body text-label-sm text-light-on-primary shadow-sm transition-colors duration-200 group-hover:bg-light-primary-container">
                        View
                        <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}
