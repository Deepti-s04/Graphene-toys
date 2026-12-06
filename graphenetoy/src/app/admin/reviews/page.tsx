import { Star } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { Badge, EmptyState, FilterTabs, PageHeader, Pagination, SearchBar, dateTime, qs } from "@/components/admin/ui";
import { ReviewControls } from "@/components/admin/review-controls";
import { pageParam } from "@/modules/admin/guard";
import { listReviewsForAdmin } from "@/modules/admin/reviews";
import { requireAdmin } from "@/server/authz";

export const metadata = { title: "Reviews" };

export default function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  return (
    <Suspense fallback={<p className="type-body-md text-on-surface-variant">Loading reviews…</p>}>
      <Reviews searchParams={searchParams} />
    </Suspense>
  );
}

async function Reviews({ searchParams }: { searchParams: PageProps<"/admin/reviews">["searchParams"] }) {
  await requireAdmin();
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const status = one(raw.status) === "HIDDEN" ? "HIDDEN" : one(raw.status) === "PUBLISHED" ? "PUBLISHED" : undefined;
  const ratingN = Number(one(raw.rating));
  const rating = Number.isInteger(ratingN) && ratingN >= 1 && ratingN <= 5 ? ratingN : undefined;
  const q = one(raw.q)?.slice(0, 80);
  const page = pageParam(one(raw.page));
  const { rows, total, pages, counts } = await listReviewsForAdmin({ status, rating, q, page });

  return (
    <>
      <PageHeader title="Reviews" description="Hide a review to take it off the product page and out of the rating. Hidden reviews can be shown again." />
      <FilterTabs
        tabs={[
          { href: `/admin/reviews${qs({ q })}`, label: "All", active: !status && !rating, count: (counts.PUBLISHED ?? 0) + (counts.HIDDEN ?? 0) },
          { href: `/admin/reviews${qs({ status: "PUBLISHED", q })}`, label: "Showing", active: status === "PUBLISHED", count: counts.PUBLISHED ?? 0 },
          { href: `/admin/reviews${qs({ status: "HIDDEN", q })}`, label: "Hidden", active: status === "HIDDEN", count: counts.HIDDEN ?? 0 },
          ...[1, 2].map((r) => ({ href: `/admin/reviews${qs({ rating: r, q })}`, label: `${r}★`, active: rating === r })),
        ]}
      />
      <SearchBar action="/admin/reviews" q={q} placeholder="Search review text, toy or customer" keep={{ status, rating: rating?.toString() }} />

      {rows.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <EmptyState title="No reviews here" />
        </div>
      ) : (
        <ul className="flex flex-col gap-gutter-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-0.5 text-amber-500" role="img" aria-label={`${r.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} className={`size-4 ${i < r.rating ? "fill-current" : "text-outline-variant"}`} aria-hidden="true" />
                    ))}
                  </span>
                  {r.verifiedPurchase && <Badge tone="good">Verified purchase</Badge>}
                  {r.status === "HIDDEN" && <Badge tone="bad">Hidden</Badge>}
                </div>
                {r.title && <p className="type-label-lg">{r.title}</p>}
                <p className="type-body-md text-pretty whitespace-pre-line">{r.body}</p>
                <p className="type-label-sm text-on-surface-variant">
                  {r.user.name} ({r.user.email}) on{" "}
                  <Link href={`/shop/${r.product.slug}`} className="text-primary hover:underline">
                    {r.product.name}
                  </Link>{" "}
                  · {dateTime(r.createdAt)}
                </p>
              </div>
              <ReviewControls reviewId={r.id} hidden={r.status === "HIDDEN"} />
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pages={pages} href={(p) => `/admin/reviews${qs({ status, rating, q, page: p })}`} />
      <p className="type-label-sm text-on-surface-variant">{total} review{total === 1 ? "" : "s"} in this view.</p>
    </>
  );
}
