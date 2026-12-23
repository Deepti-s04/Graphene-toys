import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SearchX } from "lucide-react";

import { ShopProductCard, ShopProductCardSkeleton } from "@/components/shop/shop-product-card";
import { ActiveFilterChips, ShopFilters, SortSelect, type ActiveFilters } from "@/components/shop/shop-filters";
import { ResultsRegion, ShopNavigationProvider } from "@/components/shop/shop-navigation";
import { AGE_OPTIONS, SHOP_PAGE_SIZE, priceRangeById } from "@/components/shop/shop-options";
import { ShopPagination } from "@/components/shop/shop-pagination";
import { ActionToast, BagDrawer } from "@/components/storefront/bag-drawer";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StorefrontProvider } from "@/components/storefront/storefront-provider";
import { AppError } from "@/server/api/errors";
import { AGE_GROUP_KEYS, type AgeGroup } from "@/modules/catalog/constants";
import { productListQuerySchema, type ProductListQuery } from "@/modules/catalog/schemas";
import { getAgeGroupCounts, getCategoryTree, listBrands, listProducts } from "@/modules/catalog/service";
import type { CategoryNode, ProductListResponse } from "@/modules/catalog/types";

const SHOP_TITLE = "Shop all toys · Graphene Toys";
const SHOP_DESCRIPTION =
  "Browse every toy at Graphene Toys, with live prices and stock. Filter by category, age, brand and price: RC cars, die-cast models, blocks, plush, puzzles and art kits.";

/**
 * A plain category page (/shop?category=x) is worth indexing under its own title. Any other
 * combination (search, sort, filters, page 2…) is the same toys in a different order: it points
 * back to /shop and asks search engines not to index it.
 */
export async function generateMetadata({ searchParams }: PageProps<"/shop">): Promise<Metadata> {
  const params = flatten(await searchParams);
  const keys = Object.keys(params);
  if (keys.length === 0) return { title: SHOP_TITLE, description: SHOP_DESCRIPTION, alternates: { canonical: "/shop" } };

  if (keys.length === 1 && params.category) {
    const category = findCategory(await getCategoryTree(), params.category);
    if (category) {
      const label = /toys?$/i.test(category.name) ? category.name : `${category.name} toys`;
      return {
        title: `${label} · Graphene Toys`,
        description: `Shop ${label.toLowerCase()} at Graphene Toys: ${category.productCount} toy${category.productCount === 1 ? "" : "s"} with live prices and stock, cash on delivery and fast shipping across India.`,
        alternates: { canonical: `/shop?category=${encodeURIComponent(category.slug)}` },
      };
    }
  }
  return { title: SHOP_TITLE, description: SHOP_DESCRIPTION, alternates: { canonical: "/shop" }, robots: { index: false, follow: true } };
}

// /shop: every listed product, with filters, sorting and pagination.
// State is in the URL: ?q=&category=&age=&brand=a,b&price=500-1000&inStock=true&sort=&page=
// Products, prices and stock are read live from the catalog service; category, brand and
// age counts are cached with catalog tags (ADR-012).

type SearchParams = Record<string, string | string[] | undefined>;

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <StorefrontProvider>
      <div className="flex min-h-screen flex-col bg-surface text-on-surface">
        <SiteHeader current="shop" />
        <main className="mx-auto w-full max-w-page flex-1 px-page-margin-mobile pt-gutter-lg pb-section md:px-page-margin">
          <Suspense fallback={<ShopSkeleton />}>
            <Shop searchParams={searchParams} />
          </Suspense>
        </main>
        <SiteFooter />
        <BagDrawer />
        <ActionToast />
      </div>
    </StorefrontProvider>
  );
}

/** First value of each param, trimmed; empty values dropped. */
function flatten(raw: SearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first && first.trim()) out[key] = first.trim();
  }
  return out;
}

/**
 * URL → catalogue query. Unknown or invalid values are dropped rather than failing the
 * page, so an old or hand-edited link still shows toys.
 */
function toQuery(params: Record<string, string>): { query: ProductListQuery; active: ActiveFilters } {
  const price = priceRangeById(params.price);
  const age = AGE_GROUP_KEYS.includes(params.age as AgeGroup) ? (params.age as AgeGroup) : undefined;
  const candidate: Record<string, string | number | undefined> = {
    q: params.q,
    category: params.category,
    brand: params.brand,
    ageGroup: age,
    minPrice: price?.min,
    maxPrice: price?.max,
    inStock: params.inStock === "true" ? "true" : undefined,
    sort: params.sort,
    page: params.page,
    pageSize: SHOP_PAGE_SIZE,
  };
  for (const key of Object.keys(candidate)) if (candidate[key] === undefined) delete candidate[key];

  let parsed = productListQuerySchema.safeParse(candidate);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) delete candidate[String(issue.path[0])];
    parsed = productListQuerySchema.safeParse(candidate);
  }
  const query: ProductListQuery = parsed.success ? parsed.data : { page: 1, pageSize: SHOP_PAGE_SIZE };

  const defaultSort = query.q ? "relevance" : "newest";
  return {
    query,
    active: {
      q: query.q ?? "",
      category: query.category ?? null,
      age: query.ageGroup ?? null,
      brands: query.brand ?? [],
      price: price && query.minPrice === price.min && query.maxPrice === price.max ? price.id : null,
      inStock: query.inStock ?? false,
      sort: query.sort && (query.sort !== "relevance" || query.q) ? query.sort : defaultSort,
    },
  };
}

async function listOrEmpty(query: ProductListQuery): Promise<ProductListResponse> {
  try {
    return await listProducts(query);
  } catch (error) {
    // Unknown or hidden category in the URL: show "no toys" instead of an error page.
    if (error instanceof AppError && error.code === "NOT_FOUND") {
      return { items: [], page: 1, pageSize: query.pageSize, total: 0, totalPages: 0, sort: "newest" };
    }
    throw error;
  }
}

function findCategory(nodes: CategoryNode[], slug: string | null): CategoryNode | undefined {
  if (!slug) return undefined;
  for (const node of nodes) {
    if (node.slug === slug) return node;
    const child = findCategory(node.children, slug);
    if (child) return child;
  }
  return undefined;
}

async function Shop({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = flatten(await searchParams);
  const { query, active } = toQuery(params);

  const [categories, brands, ageCounts, result] = await Promise.all([
    getCategoryTree(),
    listBrands(),
    getAgeGroupCounts(),
    listOrEmpty(query),
  ]);

  // Past the last page (e.g. after a filter shrank the results): go to the last one.
  if (result.total > 0 && query.page > result.totalPages) {
    const search = new URLSearchParams(params);
    search.set("page", String(result.totalPages));
    redirect(`/shop?${search}`);
  }

  const category = findCategory(categories, active.category);
  const first = result.total === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const last = Math.min(result.page * result.pageSize, result.total);
  const filterKey = JSON.stringify(active) + result.page;

  return (
    <ShopNavigationProvider>
      <div className="flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <nav aria-label="Breadcrumb" className="type-label-sm text-on-surface-variant">
            <Link href="/" className="hover:text-primary">
              Home
            </Link>
            <span aria-hidden="true"> / </span>
            <span aria-current="page" className="text-on-surface">
              Shop
            </span>
          </nav>
          <h1 className="type-headline-lg text-on-surface">
            {active.q ? `Results for “${active.q}”` : category ? category.name : "Shop all toys"}
          </h1>
        </header>

        <div className="flex flex-col gap-gutter-md lg:flex-row lg:items-start lg:gap-gutter-xl">
          <ShopFilters categories={categories} brands={brands} ageCounts={ageCounts} active={active} total={result.total} />

          <div className="flex min-w-0 flex-1 flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                {/* The phone "Filters" button is rendered by <ShopFilters> above. */}
                <p className="type-body-md text-on-surface-variant" aria-live="polite">
                  {result.total === 0 ? (
                    "No toys found"
                  ) : (
                    <>
                      Showing <span className="font-semibold text-on-surface tabular-nums">{first}–{last}</span> of{" "}
                      <span className="font-semibold text-on-surface tabular-nums">{result.total}</span> toys
                    </>
                  )}
                </p>
              </div>
              <SortSelect active={active} />
            </div>

            <ActiveFilterChips
              active={active}
              labels={{
                category: category?.name,
                brands: Object.fromEntries(brands.map((brand) => [brand.slug, brand.name])),
                price: priceRangeById(active.price)?.label,
                age: AGE_OPTIONS.find((option) => option.value === active.age)?.label,
              }}
            />

            <ResultsRegion className="flex flex-col gap-gutter-xl">
              {result.items.length > 0 ? (
                <ul key={filterKey} className="grid grid-cols-1 gap-x-gutter-lg gap-y-gutter-xl min-[540px]:grid-cols-2 xl:grid-cols-3">
                  {result.items.map((product, i) => (
                    <li key={product.id}>
                      <ShopProductCard product={product} index={i} />
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex animate-pop-in flex-col items-center gap-gutter-md rounded-lg bg-surface-container-low px-gutter-lg py-section text-center">
                  <SearchX className="size-10 text-outline" aria-hidden="true" />
                  <h2 className="type-title-lg text-on-surface">No toys match these filters</h2>
                  <p className="max-w-md type-body-md text-on-surface-variant">
                    Try a different search, remove a filter, or browse everything.
                  </p>
                  <Link
                    href="/shop"
                    className="xmas-cta inline-flex h-11 items-center rounded-full bg-primary px-5 type-label-lg text-on-primary motion-state-change hover:bg-primary/90 active:scale-95"
                  >
                    See all toys
                  </Link>
                </div>
              )}

              <ShopPagination page={result.page} totalPages={result.totalPages} params={params} />
            </ResultsRegion>
          </div>
        </div>
      </div>
    </ShopNavigationProvider>
  );
}

function ShopSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading toys" className="flex flex-col gap-gutter-lg">
      <div className="h-10 w-64 animate-pulse rounded-md bg-surface-container" />
      <div className="flex gap-gutter-xl">
        <div className="hidden w-64 shrink-0 flex-col gap-3 lg:flex">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="h-8 animate-pulse rounded-md bg-surface-container" />
          ))}
        </div>
        <div className="grid flex-1 grid-cols-1 gap-x-gutter-lg gap-y-gutter-xl min-[540px]:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: SHOP_PAGE_SIZE }, (_, i) => (
            <ShopProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

