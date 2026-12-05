"use server";

import { headers } from "next/headers";

import { reviewInputSchema, reviewListSchema } from "@/modules/reviews/schemas";
import { deleteReview, findReviewableProduct, getRatingSummary, listReviews, saveReview } from "@/modules/reviews/service";
import type { RatingSummary, ReviewDto, ReviewPage } from "@/modules/reviews/types";
import { runAction, type ActionResult } from "@/server/api/action";
import { requireApiUser } from "@/server/api/session";
import { parseOrThrow, slugSchema } from "@/server/api/validate";
import { getSession } from "@/server/authz";
import { clientIpFromHeaders, enforceRateLimit } from "@/server/rate-limit";

// Reviews on /shop/[slug]. Writing needs sign-in (one review per customer per product);
// reading is public and rate limited like other catalogue reads.

export async function loadReviewsAction(slug: unknown, query: unknown): Promise<ActionResult<ReviewPage>> {
  return runAction("loadReviews", async () => {
    await enforceRateLimit("catalog.read", clientIpFromHeaders(await headers()));
    const product = await findReviewableProduct(parseOrThrow(slugSchema, slug));
    const session = await getSession();
    return listReviews(product.id, parseOrThrow(reviewListSchema, query), session?.user.id ?? null);
  });
}

export async function saveReviewAction(
  slug: unknown,
  input: unknown,
): Promise<ActionResult<{ review: ReviewDto; summary: RatingSummary }>> {
  return runAction("saveReview", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("reviews.write", session.user.id, "You've edited reviews a lot just now. Try again in a few minutes.");
    const product = await findReviewableProduct(parseOrThrow(slugSchema, slug));
    const data = parseOrThrow(reviewInputSchema, input);
    const review = await saveReview(session.user.id, product.id, data);
    return { review, summary: await getRatingSummary(product.id) };
  });
}

export async function deleteReviewAction(slug: unknown): Promise<ActionResult<{ summary: RatingSummary }>> {
  return runAction("deleteReview", async () => {
    const session = await requireApiUser();
    await enforceRateLimit("reviews.write", session.user.id);
    const product = await findReviewableProduct(parseOrThrow(slugSchema, slug));
    await deleteReview(session.user.id, product.id);
    return { summary: await getRatingSummary(product.id) };
  });
}
