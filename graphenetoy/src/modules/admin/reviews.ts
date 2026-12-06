import "server-only";

import type { Prisma, ReviewStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { notFound } from "@/server/api/errors";

import { PAGE_SIZE } from "./guard";

export type ReviewFilter = { status?: ReviewStatus; rating?: number; q?: string; page: number };

export async function listReviewsForAdmin({ status, rating, q, page }: ReviewFilter) {
  const where: Prisma.ReviewWhereInput = {
    ...(status ? { status } : {}),
    ...(rating ? { rating } : {}),
    ...(q
      ? {
          OR: [
            { body: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { product: { name: { contains: q, mode: "insensitive" } } },
            { user: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, counts] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { product: { select: { name: true, slug: true } }, user: { select: { name: true, email: true } } },
    }),
    prisma.review.count({ where }),
    prisma.review.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const by = Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<ReviewStatus, number>>;
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), counts: by };
}

export async function setReviewStatus(id: string, status: ReviewStatus, adminId: string) {
  return prisma.$transaction(async (tx) => {
    const review = await tx.review.findUnique({ where: { id }, select: { id: true, status: true, product: { select: { slug: true } } } });
    if (!review) throw notFound("Review");
    if (review.status !== status) {
      await tx.review.update({ where: { id }, data: { status } });
      await tx.auditLog.create({
        data: { actorId: adminId, action: `review.${status.toLowerCase()}`, targetType: "Review", targetId: id, metadata: { from: review.status, to: status } },
      });
    }
    return { slug: review.product.slug, status };
  });
}
