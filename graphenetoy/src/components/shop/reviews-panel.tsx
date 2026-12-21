"use client";

import Link from "next/link";
import { useEffect, useId, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, LoaderCircle, MessageSquarePlus, Pencil, Star, Trash2, X } from "lucide-react";

import { deleteReviewAction, loadReviewsAction, saveReviewAction } from "@/app/(store)/shop/[slug]/review-actions";
import { StarRating } from "@/components/storefront/star-rating";
import { cn } from "@/lib/utils";
import type { ReviewSort } from "@/modules/reviews/schemas";
import type { RatingSummary, ReviewDto, ReviewPage } from "@/modules/reviews/types";

// Ratings & reviews (Amazon style): average and star breakdown on the left (click a bar to
// filter), reviews on the right with sort and "show more", and a write/edit dialog.

const STAR_WORDS = ["", "Didn't like it", "It's okay", "Liked it", "Really liked it", "Loved it"];
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });

export function ReviewsPanel({
  slug,
  productName,
  signedIn,
  initialSummary,
  initialPage,
  initialMine,
}: {
  slug: string;
  productName: string;
  signedIn: boolean;
  initialSummary: RatingSummary;
  initialPage: ReviewPage;
  initialMine: ReviewDto | null;
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [mine, setMine] = useState(initialMine);
  const [filter, setFilter] = useState<number | null>(null);
  const [sort, setSort] = useState<ReviewSort>("top");
  const [items, setItems] = useState(initialPage.items);
  const [total, setTotal] = useState(initialPage.total);
  const [hasMore, setHasMore] = useState(initialPage.hasMore);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, startLoading] = useTransition();

  function load(next: { rating: number | null; sort: ReviewSort; page: number }) {
    setError(null);
    startLoading(async () => {
      const result = await loadReviewsAction(slug, next);
      if (!result.ok) return setError(result.message);
      setItems((current) => (next.page === 1 ? result.data.items : [...current, ...result.data.items]));
      setTotal(result.data.total);
      setHasMore(result.data.hasMore);
      setPage(next.page);
    });
  }

  function applyFilter(rating: number | null) {
    setFilter(rating);
    load({ rating, sort, page: 1 });
  }

  const writeButton = signedIn ? (
    <button
      type="button"
      onClick={() => setFormOpen(true)}
      className="group inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-primary px-5 type-label-lg text-primary motion-state-change hover:bg-primary/10 active:scale-95"
    >
      {mine ? <Pencil className="size-4" aria-hidden="true" /> : <MessageSquarePlus className="size-4 transition-transform duration-200 group-hover:-rotate-12" aria-hidden="true" />}
      {mine ? "Edit your review" : "Write a review"}
    </button>
  ) : (
    <Link
      href={`/login?next=${encodeURIComponent(`/shop/${slug}#reviews`)}`}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-primary px-5 type-label-lg text-primary motion-state-change hover:bg-primary/10 active:scale-95"
    >
      Sign in to write a review
    </Link>
  );

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-28">
      <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Summary */}
        <div className="flex flex-col gap-gutter-md lg:sticky lg:top-28 lg:self-start">
          <h2 id="reviews-title" className="type-headline-md text-on-surface">
            Ratings &amp; reviews
          </h2>
          {summary.count > 0 ? (
            <>
              <div className="flex items-center gap-3">
                <StarRating rating={summary.average} className="[&>span]:size-6 [&_svg]:size-6" />
                <span className="type-title-lg text-on-surface">{summary.average.toFixed(1)} out of 5</span>
              </div>
              <p className="type-body-md text-on-surface-variant">
                {summary.count} verified {summary.count === 1 ? "rating" : "ratings"}
              </p>
              <ul className="flex flex-col gap-1.5" aria-label="Rating breakdown; choose a row to filter reviews">
                {([5, 4, 3, 2, 1] as const).map((stars) => {
                  const n = summary.histogram[stars];
                  const pct = summary.count ? Math.round((n / summary.count) * 100) : 0;
                  const active = filter === stars;
                  return (
                    <li key={stars}>
                      <button
                        type="button"
                        disabled={n === 0}
                        aria-pressed={active}
                        onClick={() => applyFilter(active ? null : stars)}
                        className={cn(
                          "group grid w-full grid-cols-[3.5rem_1fr_2.75rem] items-center gap-2 rounded-md px-1.5 py-1 text-left type-label-lg motion-state-change enabled:hover:bg-surface-container-low disabled:cursor-default disabled:opacity-60",
                          active && "bg-primary/10",
                        )}
                      >
                        <span className={cn("text-primary", n > 0 && "group-hover:underline")}>{stars} star</span>
                        <span className="h-4 overflow-hidden rounded-sm border border-outline-variant bg-surface-container-low">
                          <span
                            className="block h-full rounded-r-sm bg-amber-400 transition-[width] duration-700 ease-standard"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="text-right text-on-surface-variant tabular-nums">{pct}%</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="type-body-md text-on-surface-variant">
              No verified ratings yet. The stars are made from shoppers who bought this toy.
            </p>
          )}
          {summary.unverified > 0 && (
            <p className="type-label-sm text-on-surface-variant">
              {summary.unverified} more {summary.unverified === 1 ? "review is" : "reviews are"} from shoppers who haven&apos;t bought this toy. They&apos;re shown below but aren&apos;t counted in the rating.
            </p>
          )}
          <div className="flex flex-col gap-2 border-t border-outline-variant pt-gutter-md">
            <h3 className="type-title-md text-on-surface">Review this toy</h3>
            <p className="type-body-md text-on-surface-variant">Share your thoughts with other families.</p>
            {writeButton}
          </div>
        </div>

        {/* Reviews */}
        <div className="flex min-w-0 flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <p className="type-body-md text-on-surface-variant" aria-live="polite">
              {filter ? (
                <>
                  {total} {total === 1 ? "review" : "reviews"} with {filter} star{filter === 1 ? "" : "s"} ·{" "}
                  <button type="button" onClick={() => applyFilter(null)} className="text-primary underline-offset-2 hover:underline">
                    Show all
                  </button>
                </>
              ) : (
                `${total} ${total === 1 ? "review" : "reviews"}`
              )}
            </p>
            {total > 1 && (
              <label className="flex items-center gap-2 type-label-lg text-on-surface">
                Sort by
                <select
                  value={sort}
                  onChange={(event) => {
                    const next = event.target.value as ReviewSort;
                    setSort(next);
                    load({ rating: filter, sort: next, page: 1 });
                  }}
                  className="h-9 rounded-full border border-outline-variant bg-surface-container-lowest px-3 type-label-lg"
                >
                  <option value="top">Top reviews</option>
                  <option value="recent">Most recent</option>
                </select>
              </label>
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-error/10 px-gutter-sm py-2 type-label-sm text-error">
              {error}
            </p>
          )}

          <ul className={cn("flex flex-col gap-gutter-sm transition-opacity", loading && page === 1 && "opacity-50")}>
            {items.map((review, i) => (
              <li key={review.id} style={{ animationDelay: `${Math.min(i, 4) * 50}ms` }} className="animate-pop-in">
                <ReviewCard
                  review={review}
                  onEdit={() => setFormOpen(true)}
                  onDeleted={(next) => {
                    setSummary(next);
                    setMine(null);
                    load({ rating: filter, sort, page: 1 });
                  }}
                  slug={slug}
                />
              </li>
            ))}
          </ul>

          {items.length === 0 && !loading && (
            <div className="flex flex-col items-center gap-2 rounded-lg bg-surface-container-low px-gutter-lg py-gutter-xl text-center">
              <Star className="size-8 text-amber-400" aria-hidden="true" />
              <p className="type-title-md text-on-surface">{filter ? "No reviews with this rating yet" : "No reviews yet"}</p>
            </div>
          )}

          {hasMore && (
            <button
              type="button"
              onClick={() => load({ rating: filter, sort, page: page + 1 })}
              disabled={loading}
              className="inline-flex h-11 w-fit items-center gap-2 self-center rounded-full border border-outline px-6 type-label-lg text-on-surface motion-state-change hover:bg-surface-container active:scale-95 disabled:opacity-60"
            >
              {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
              Show more reviews
            </button>
          )}
        </div>
      </div>

      {formOpen && (
        <ReviewDialog
          slug={slug}
          productName={productName}
          existing={mine}
          onClose={() => setFormOpen(false)}
          onSaved={(review, next) => {
            setMine(review);
            setSummary(next);
            setFormOpen(false);
            setFilter(null);
            load({ rating: null, sort, page: 1 });
          }}
        />
      )}
    </section>
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const AVATAR_TINTS = ["bg-sky-500", "bg-rose-400", "bg-emerald-500", "bg-amber-500", "bg-violet-500"] as const;

function ReviewCard({
  review,
  slug,
  onEdit,
  onDeleted,
}: {
  review: ReviewDto;
  slug: string;
  onEdit: () => void;
  onDeleted: (summary: RatingSummary) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, startDeleting] = useTransition();
  const tint = AVATAR_TINTS[review.author.length % AVATAR_TINTS.length];

  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-lg border bg-surface-container-lowest p-gutter-md motion-card-hover hover:shadow-card-hover",
        review.mine ? "border-primary/50 ring-1 ring-primary/20" : "border-outline-variant",
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full type-label-sm font-bold text-white", tint)} aria-hidden="true">
          {initials(review.author)}
        </span>
        <span className="type-label-lg text-on-surface">{review.author}</span>
        {review.mine && <span className="rounded-full bg-primary/10 px-2 py-0.5 type-label-sm text-primary">Your review</span>}
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <StarRating rating={review.rating} />
        {review.title && <h3 className="type-title-md text-on-surface">{review.title}</h3>}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 type-label-sm text-on-surface-variant">
        Reviewed on {dateFormat.format(new Date(review.createdAt))}
        {review.edited && <span>· Edited</span>}
        {review.verifiedPurchase ? (
          <span className="inline-flex items-center gap-1 font-semibold text-secondary">
            <BadgeCheck className="size-3.5" aria-hidden="true" />
            Verified purchase
          </span>
        ) : (
          <span>· Not a verified purchase</span>
        )}
      </p>
      <p className="type-body-md whitespace-pre-line text-pretty text-on-surface">{review.body}</p>
      {review.mine && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 type-label-sm text-primary motion-state-change hover:bg-primary/10"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            Edit
          </button>
          {confirming ? (
            <span className="inline-flex animate-pop-in items-center gap-2 type-label-sm text-on-surface">
              Delete your review?
              <button
                type="button"
                disabled={deleting}
                onClick={() =>
                  startDeleting(async () => {
                    const result = await deleteReviewAction(slug);
                    if (result.ok) onDeleted(result.data.summary);
                    else setConfirming(false);
                  })
                }
                className="rounded-full bg-error px-3 py-1.5 text-white motion-state-change hover:bg-error/90 disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="rounded-full px-3 py-1.5 hover:bg-surface-container">
                Cancel
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 type-label-sm text-on-surface-variant motion-state-change hover:bg-error/10 hover:text-error"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Delete
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function ReviewDialog({
  slug,
  productName,
  existing,
  onClose,
  onSaved,
}: {
  slug: string;
  productName: string;
  existing: ReviewDto | null;
  onClose: () => void;
  onSaved: (review: ReviewDto, summary: RatingSummary) => void;
}) {
  const titleId = useId();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [preview, setPreview] = useState(0);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (rating === 0) {
      setErrors({ rating: "Choose a star rating." });
      return;
    }
    startSaving(async () => {
      const result = await saveReviewAction(slug, { rating, title, body });
      if (result.ok) return onSaved(result.data.review, result.data.summary);
      const fieldErrors: Record<string, string> = {};
      for (const [key, messages] of Object.entries(result.fields ?? {})) fieldErrors[key] = messages[0];
      setErrors(fieldErrors);
      setFormError(result.fields ? null : result.message);
    });
  }

  const shown = preview || rating;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-gutter-lg">
      <div className="absolute inset-0 animate-in bg-on-surface/40 fade-in" onClick={onClose} aria-hidden="true" />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={submit}
        noValidate
        className="relative flex max-h-[92dvh] w-full max-w-lg animate-in flex-col gap-gutter-md overflow-y-auto rounded-t-xl bg-surface-container-lowest p-gutter-lg shadow-2xl duration-200 slide-in-from-bottom-6 sm:rounded-xl"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h2 id={titleId} className="type-title-lg text-on-surface">
              {existing ? "Edit your review" : "Write a review"}
            </h2>
            <p className="type-body-md text-on-surface-variant">{productName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 type-label-lg text-on-surface">Overall rating</legend>
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Overall rating" onMouseLeave={() => setPreview(0)}>
            {[1, 2, 3, 4, 5].map((stars) => (
              <button
                key={stars}
                type="button"
                role="radio"
                aria-checked={rating === stars}
                aria-label={`${stars} star${stars === 1 ? "" : "s"}: ${STAR_WORDS[stars]}`}
                onMouseEnter={() => setPreview(stars)}
                onClick={() => {
                  setRating(stars);
                  setErrors((e) => ({ ...e, rating: "" }));
                }}
                className="rounded-md p-0.5 motion-state-change hover:scale-115 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Star
                  className={cn(
                    "size-9 transition-colors duration-150",
                    stars <= shown ? "fill-amber-400 text-amber-400" : "text-outline",
                  )}
                  aria-hidden="true"
                />
              </button>
            ))}
            <span key={shown} className="ml-2 animate-pop-in type-label-lg text-on-surface-variant">
              {STAR_WORDS[shown]}
            </span>
          </div>
          {errors.rating && <p className="type-label-sm text-error">{errors.rating}</p>}
        </fieldset>

        <label className="flex flex-col gap-1.5">
          <span className="type-label-lg text-on-surface">
            Headline <span className="font-normal text-on-surface-variant">(optional)</span>
          </span>
          <input
            name="title"
            value={title}
            maxLength={100}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What's most important to know?"
            className="h-11 rounded-md border border-outline bg-surface-container-lowest px-3 type-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
          {errors.title && <span className="type-label-sm text-error">{errors.title}</span>}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="type-label-lg text-on-surface">Your review</span>
          <textarea
            name="body"
            value={body}
            rows={5}
            maxLength={2000}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What did your child like? How was the quality, size and age fit?"
            className={cn(
              "rounded-md border bg-surface-container-lowest px-3 py-2 type-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25",
              errors.body ? "border-error" : "border-outline",
            )}
          />
          <span className="flex justify-between type-label-sm text-on-surface-variant">
            <span className="text-error">{errors.body}</span>
            <span className="tabular-nums">{body.trim().length}/2000</span>
          </span>
        </label>

        {formError && (
          <p role="alert" className="type-label-sm text-error">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary type-label-lg text-on-primary motion-state-change hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60"
        >
          {saving && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          {existing ? "Save changes" : "Submit review"}
        </button>
        <p className="text-center type-label-sm text-on-surface-variant">
          Reviews show your first name and last initial.
        </p>
      </form>
    </div>,
    document.body,
  );
}
