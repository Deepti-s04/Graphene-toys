import "server-only";

import type { OrderStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { LISTABLE_PRODUCT } from "@/modules/catalog/service";
import { notFound } from "@/server/api/errors";

import { REVIEW_PAGE_SIZE, type ReviewInput, type ReviewListQuery } from "./schemas";
import type { RatingSummary, ReviewDto, ReviewPage } from "./types";

// Ratings and reviews (ADR-017). Read live (they change often and the queries are small
// and indexed); only PUBLISHED reviews are shown or counted. Authors are shown as first
// name + last initial, never their email.

/** Orders that count as a purchase for the "Verified purchase" badge. */
const PURCHASED: OrderStatus[] = ["CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED", "DELIVERED"];

function displayName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  // Phone sign-ups are named after their phone number, and some people type their email as
  // a name: neither may ever be shown publicly.
  if (parts.length === 0 || /\d{5,}/.test(name) || name.includes("@")) return "Graphene Toys customer";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

type ReviewRow = Prisma.ReviewGetPayload<{ include: { user: { select: { name: true } } } }>;

function toDto(row: ReviewRow, viewerId: string | null): ReviewDto {
  return {
    id: row.id,
    rating: row.rating,
    title: row.title,
    body: row.body,
    author: displayName(row.user.name),
    verifiedPurchase: row.verifiedPurchase,
    createdAt: row.createdAt.toISOString(),
    edited: row.updatedAt.getTime() - row.createdAt.getTime() > 60_000,
    mine: row.userId === viewerId,
  };
}

/**
 * The star rating is made from verified purchases only (what Amazon and Flipkart weight most),
 * so it can't be pushed up or down by accounts that never bought the toy. Everyone's reviews
 * are still listed, with the "Verified purchase" label where it applies.
 */
export async function getRatingSummary(productId: string): Promise<RatingSummary> {
  const [groups, unverified] = await Promise.all([
    prisma.review.groupBy({
      by: ["rating"],
      where: { productId, status: "PUBLISHED", verifiedPurchase: true },
      _count: { _all: true },
    }),
    prisma.review.count({ where: { productId, status: "PUBLISHED", verifiedPurchase: false } }),
  ]);
  const histogram: RatingSummary["histogram"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let count = 0;
  let total = 0;
  for (const group of groups) {
    const stars = group.rating as 1 | 2 | 3 | 4 | 5;
    histogram[stars] = group._count._all;
    count += group._count._all;
    total += group.rating * group._count._all;
  }
  return { average: count ? Math.round((total / count) * 10) / 10 : 0, count, histogram, unverified };
}

export async function listReviews(productId: string, query: ReviewListQuery, viewerId: string | null): Promise<ReviewPage> {
  const where: Prisma.ReviewWhereInput = {
    productId,
    status: "PUBLISHED",
    ...(query.rating ? { rating: query.rating } : {}),
  };
  // "Top": verified buyers first, then most stars, then newest. "Recent": newest first.
  const orderBy: Prisma.ReviewOrderByWithRelationInput[] =
    query.sort === "recent"
      ? [{ createdAt: "desc" }, { id: "asc" }]
      : [{ verifiedPurchase: "desc" }, { rating: "desc" }, { createdAt: "desc" }, { id: "asc" }];
  const [rows, total] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * REVIEW_PAGE_SIZE,
      take: REVIEW_PAGE_SIZE,
      include: { user: { select: { name: true } } },
    }),
    prisma.review.count({ where }),
  ]);
  return {
    items: rows.map((row) => toDto(row, viewerId)),
    total,
    hasMore: query.page * REVIEW_PAGE_SIZE < total,
  };
}

export async function getMyReview(productId: string, userId: string): Promise<ReviewDto | null> {
  const row = await prisma.review.findUnique({
    where: { productId_userId: { productId, userId } },
    include: { user: { select: { name: true } } },
  });
  return row ? toDto(row, userId) : null;
}

/** The product a review is for: published and listable, else NOT_FOUND. */
export async function findReviewableProduct(slug: string) {
  const product = await prisma.product.findFirst({ where: { slug, ...LISTABLE_PRODUCT }, select: { id: true } });
  if (!product) throw notFound("Product");
  return product;
}

/** Creates or replaces the signed-in customer's review of a product. */
export async function saveReview(userId: string, productId: string, input: Required<Pick<ReviewInput, "rating" | "body">> & { title?: string }): Promise<ReviewDto> {
  const bought = await prisma.orderItem.findFirst({
    where: { variant: { productId }, order: { userId, status: { in: PURCHASED } } },
    select: { id: true },
  });
  const data = { rating: input.rating, title: input.title ?? null, body: input.body, verifiedPurchase: Boolean(bought) };
  const row = await prisma.review.upsert({
    where: { productId_userId: { productId, userId } },
    // Editing doesn't un-hide a review an admin hid.
    update: data,
    create: { ...data, productId, userId },
    include: { user: { select: { name: true } } },
  });
  return toDto(row, userId);
}

export async function deleteReview(userId: string, productId: string): Promise<void> {
  await prisma.review.deleteMany({ where: { productId, userId } });
}
