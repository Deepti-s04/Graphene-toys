import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

import { JsonLd } from "@/components/seo/json-ld";
import { absoluteUrl, SITE_NAME } from "@/lib/seo";

import { BuyBox } from "@/components/shop/buy-box";
import { ProductDetailsTabs } from "@/components/shop/product-details-tabs";
import { ProductGallery } from "@/components/shop/product-gallery";
import { ReviewsPanel } from "@/components/shop/reviews-panel";
import { ShopProductCard } from "@/components/shop/shop-product-card";
import { ageLabel } from "@/components/shop/shop-options";
import { StarRating } from "@/components/storefront/star-rating";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import { AppError } from "@/server/api/errors";
import { getProductBySlug, getProductMeta, listProducts } from "@/modules/catalog/service";
import type { ProductDetail } from "@/modules/catalog/types";
import { getMyReview, getRatingSummary, listReviews } from "@/modules/reviews/service";
import { getSession } from "@/server/authz";

// /shop/[slug]: one product, read from the database through the catalog service.
// Content is cached with catalog tags; variant prices, stock and reviews are read live
// (ADR-012, ADR-017). Layout follows the owner's product-page design.

/** The product, or null when it doesn't exist, isn't published or the slug is malformed. */
async function findProduct(slug: string): Promise<ProductDetail | null> {
  try {
    return await getProductBySlug(slug);
  } catch (error) {
    if (error instanceof AppError && (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR")) return null;
    throw error;
  }
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  // Cached content only (no live stock read), so the <head> can be prerendered.
  const product = await getProductMeta(slug);
  if (!product) return { title: "Toy not found · Graphene Toys" };
  const description = (product.shortDescription ?? product.description).replace(/\s+/g, " ").trim().slice(0, 160);
  const image = product.images[0] ? [{ url: product.images[0].url, alt: product.images[0].alt }] : undefined;
  return {
    title: `${product.name} · Graphene Toys`,
    description,
    alternates: { canonical: `/shop/${slug}` },
    openGraph: { type: "website", title: product.name, description, url: `/shop/${slug}`, images: image },
    twitter: { card: "summary_large_image", title: product.name, description, images: image?.map((i) => i.url) },
  };
}

export default function ShopProductPage({ params }: PageProps<"/shop/[slug]">) {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-surface text-on-surface">
        <SiteHeader current="shop" />
        <main className="mx-auto w-full max-w-6xl flex-1 px-page-margin-mobile pt-gutter-lg pb-section md:px-page-margin">
          <Suspense fallback={<ProductSkeleton />}>
            <Product params={params} />
          </Suspense>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}

async function Product({ params }: { params: PageProps<"/shop/[slug]">["params"] }) {
  const { slug } = await params;
  const product = await findProduct(slug);
  if (!product) notFound();

  // More from the same top-level category (includes subcategories), and the rating line.
  const [related, rating] = await Promise.all([
    listProducts({ page: 1, pageSize: 5, sort: "newest", category: product.breadcrumbs[0]?.slug }),
    getRatingSummary(product.id),
  ]);
  const moreToys = related.items.filter((other) => other.id !== product.id).slice(0, 4);
  const images = product.images.map(({ url, alt }) => ({ url, alt }));
  const age = ageLabel(product.ageMin, product.ageMax);

  // Specs: the product's own list, plus facts we always know.
  const has = (label: string) => product.specifications.some((spec) => spec.label.toLowerCase() === label.toLowerCase());
  const specs = [
    ...product.specifications,
    ...(has("Age") ? [] : [{ label: "Age", value: `${age.replace("Ages ", "")} years` }]),
    ...(has("Category") ? [] : [{ label: "Category", value: product.category.name }]),
    ...(product.brand && !has("Brand") ? [{ label: "Brand", value: product.brand.name }] : []),
    ...(product.variants.length > 1 ? [{ label: "Options", value: `${product.variants.length} to choose from` }] : []),
  ];

  // Schema.org Product + Offer + rating + breadcrumbs: price, stock and stars in search results and
  // AI answers. Rating counts verified purchases only (ADR-046), so it matches what shoppers see.
  const inStock = product.variants.some((v) => v.availability.status !== "out_of_stock");
  const offerBase = { "@type": "Offer", priceCurrency: product.priceRange.currency, availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`, itemCondition: "https://schema.org/NewCondition", url: absoluteUrl(`/shop/${product.slug}`) };
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": absoluteUrl(`/shop/${product.slug}#product`),
    name: product.name,
    description: (product.shortDescription ?? product.description).replace(/\s+/g, " ").trim(),
    sku: product.variants[0]?.sku,
    image: product.images.map((i) => i.url),
    category: product.breadcrumbs.map((c) => c.name).join(" > ") || product.category.name,
    brand: { "@type": "Brand", name: product.brand?.name ?? SITE_NAME },
    ...(product.ageMin !== null ? { audience: { "@type": "PeopleAudience", suggestedMinAge: product.ageMin, ...(product.ageMax !== null ? { suggestedMaxAge: product.ageMax } : {}) } } : {}),
    offers:
      product.variants.length > 1 && product.priceRange.minPaise !== product.priceRange.maxPaise
        ? { ...offerBase, "@type": "AggregateOffer", lowPrice: (product.priceRange.minPaise / 100).toFixed(2), highPrice: (product.priceRange.maxPaise / 100).toFixed(2), offerCount: product.variants.length }
        : { ...offerBase, price: (product.priceRange.minPaise / 100).toFixed(2) },
    ...(rating.count > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.average, reviewCount: rating.count, bestRating: 5, worstRating: 1 } } : {}),
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Shop", item: absoluteUrl("/shop") },
      ...product.breadcrumbs.map((c, i) => ({ "@type": "ListItem", position: i + 2, name: c.name, item: absoluteUrl(`/shop?category=${encodeURIComponent(c.slug)}`) })),
      { "@type": "ListItem", position: product.breadcrumbs.length + 2, name: product.name },
    ],
  };

  return (
    <div className="flex flex-col gap-section">
      <JsonLd data={[productJsonLd, breadcrumbJsonLd]} />
      <div className="flex flex-col gap-gutter-lg">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-sm">
          <Link
            href="/shop"
            className="group inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 type-label-lg text-on-surface shadow-sm motion-state-change hover:-translate-y-0.5 hover:shadow-md"
          >
            <ArrowLeft className="size-4 transition-transform duration-200 group-hover:-translate-x-1" aria-hidden="true" />
            Back to all toys
          </Link>
          <ol className="flex flex-wrap items-center gap-1.5 type-label-sm text-on-surface-variant">
            {product.breadcrumbs.map((crumb, i) => (
              <li key={crumb.slug} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden="true">/</span>}
                <Link href={`/shop?category=${crumb.slug}`} className="hover:text-primary">
                  {crumb.name}
                </Link>
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true">/</span>
              <span aria-current="page" className="text-on-surface">
                {product.name}
              </span>
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5">
            <ProductGallery images={images} name={product.name} productId={product.id} slug={product.slug} pricePaise={Math.min(...product.variants.map((v) => v.price.pricePaise))} />
          </div>

          <div className="flex flex-col gap-gutter-md lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-100 px-3 py-1 type-mono-md text-emerald-800 shadow-sm">{age}</span>
              <Link
                href={`/shop?category=${product.category.slug}`}
                className="rounded-full bg-sky-100 px-3 py-1 type-label-sm text-primary shadow-sm motion-state-change hover:-translate-y-0.5 hover:bg-sky-200"
              >
                {product.category.name}
              </Link>
              {product.brand && (
                <Link
                  href={`/shop?brand=${product.brand.slug}`}
                  className="rounded-full bg-amber-100 px-3 py-1 type-label-sm text-amber-900 shadow-sm motion-state-change hover:-translate-y-0.5 hover:bg-amber-200"
                >
                  {product.brand.name}
                </Link>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <h1 className="type-headline-lg text-balance text-on-surface">{product.name}</h1>
              <a
                href="#reviews"
                className="group inline-flex w-fit flex-wrap items-center gap-2 type-label-lg text-on-surface motion-state-change hover:text-primary"
              >
                {rating.count > 0 ? (
                  <>
                    <span className="tabular-nums">{rating.average.toFixed(1)}</span>
                    <StarRating rating={rating.average} className="transition-transform duration-200 group-hover:scale-105" />
                    <span className="text-primary underline-offset-2 group-hover:underline">
                      {rating.count} {rating.count === 1 ? "rating" : "ratings"}
                    </span>
                  </>
                ) : (
                  <>
                    <StarRating rating={0} />
                    <span className="text-primary underline-offset-2 group-hover:underline">No ratings yet · Write the first review</span>
                  </>
                )}
              </a>
            </div>

            {product.shortDescription && (
              <p className="max-w-prose type-body-lg text-pretty text-on-surface-variant">{product.shortDescription}</p>
            )}

            <BuyBox
              product={{ id: product.id, slug: product.slug, name: product.name, image: images[0]?.url ?? null, amazonAsin: product.amazonAsin }}
              variants={product.variants}
              options={product.options}
            />
          </div>
        </div>
      </div>

      <ProductDetailsTabs
        data={{
          name: product.name,
          image: images[0] ?? null,
          description: product.description,
          highlights: product.highlights,
          playSteps: product.playSteps,
          boxContents: product.boxContents,
          specs,
          safetyNotes: product.safetyNotes,
          ageLabel: age,
        }}
      />

      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-surface-container" />}>
        <Reviews productId={product.id} slug={product.slug} name={product.name} />
      </Suspense>

      {moreToys.length > 0 && (
        <section aria-labelledby="more-title" className="flex flex-col gap-gutter-lg">
          <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
            <h2 id="more-title" className="type-headline-md text-on-surface">
              More in {product.breadcrumbs[0]?.name ?? product.category.name}
            </h2>
            <Link
              href={`/shop?category=${product.breadcrumbs[0]?.slug ?? product.category.slug}`}
              className="type-label-lg text-primary underline-offset-4 hover:underline"
            >
              See all
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-gutter-sm sm:gap-gutter-md lg:grid-cols-4">
            {moreToys.map((other, i) => (
              <li key={other.id}>
                <ShopProductCard product={other} index={i} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading toy" className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-12 lg:gap-10">
      <div className="aspect-square animate-pulse rounded-xl bg-surface-container lg:col-span-5" />
      <div className="flex flex-col gap-gutter-md lg:col-span-7">
        <div className="h-6 w-40 animate-pulse rounded-full bg-surface-container" />
        <div className="h-10 w-3/4 animate-pulse rounded-md bg-surface-container" />
        <div className="h-5 w-full animate-pulse rounded-full bg-surface-container" />
        <div className="h-9 w-48 animate-pulse rounded-md bg-surface-container" />
        <div className="h-24 w-full animate-pulse rounded-md bg-surface-container" />
      </div>
    </div>
  );
}

/** Ratings & reviews, read live per request; knows whether the viewer is signed in. */
async function Reviews({ productId, slug, name }: { productId: string; slug: string; name: string }) {
  const session = await getSession();
  const viewerId = session?.user.id ?? null;
  const [summary, page, mine] = await Promise.all([
    getRatingSummary(productId),
    listReviews(productId, { rating: null, sort: "top", page: 1 }, viewerId),
    viewerId ? getMyReview(productId, viewerId) : Promise.resolve(null),
  ]);
  return (
    <ReviewsPanel
      slug={slug}
      productName={name}
      signedIn={Boolean(session)}
      initialSummary={summary}
      initialPage={page}
      initialMine={mine}
    />
  );
}
