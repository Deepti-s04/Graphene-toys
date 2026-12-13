import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";

import { istToDate, type CouponInput } from "./coupon-schema";
import { PAGE_SIZE } from "./guard";

export type CouponFilter = "all" | "live" | "paused" | "expired";

function liveWhere(now: Date): Prisma.CouponWhereInput {
  return { isActive: true, startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] };
}

export function couponState(c: { isActive: boolean; startsAt: Date; expiresAt: Date | null; usageLimit: number | null; usedCount: number }, now = new Date()) {
  if (!c.isActive) return "paused" as const;
  if (c.expiresAt && c.expiresAt <= now) return "expired" as const;
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return "used up" as const;
  if (c.startsAt > now) return "scheduled" as const;
  return "live" as const;
}

export async function listCoupons({ q, filter, page }: { q?: string; filter: CouponFilter; page: number }) {
  const now = new Date();
  const where: Prisma.CouponWhereInput = {
    ...(filter === "live" ? liveWhere(now) : filter === "paused" ? { isActive: false } : filter === "expired" ? { expiresAt: { lte: now } } : {}),
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { title: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, total, live, paused, expired, all] = await Promise.all([
    prisma.coupon.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.coupon.count({ where }),
    prisma.coupon.count({ where: liveWhere(now) }),
    prisma.coupon.count({ where: { isActive: false } }),
    prisma.coupon.count({ where: { expiresAt: { lte: now } } }),
    prisma.coupon.count(),
  ]);
  // What each coupon has actually given away (only uses that still count).
  const given = await prisma.couponRedemption.groupBy({
    by: ["couponId"],
    where: { couponId: { in: rows.map((r) => r.id) }, status: "APPLIED" },
    _sum: { discountPaise: true },
  });
  const discountBy = new Map(given.map((g) => [g.couponId, g._sum.discountPaise ?? 0]));
  return {
    rows: rows.map((r) => ({ ...r, givenPaise: discountBy.get(r.id) ?? 0 })),
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    counts: { all, live, paused, expired },
  };
}

export async function getCoupon(id: string) {
  return prisma.coupon.findUnique({ where: { id } });
}

/** Recent uses of one coupon, for its edit page. */
export async function recentRedemptions(couponId: string, take = 10) {
  return prisma.couponRedemption.findMany({
    where: { couponId },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, discountPaise: true, status: true, createdAt: true, user: { select: { name: true } }, order: { select: { orderNumber: true } } },
  });
}

export async function saveCoupon(input: CouponInput, adminId: string): Promise<{ id: string }> {
  const percent = input.type === "PERCENT";
  const data = {
    code: input.code,
    title: input.title,
    description: input.description || null,
    type: input.type,
    value: percent ? Number(input.value) : Math.round(Number(input.value) * 100),
    maxDiscountPaise: percent ? input.maxDiscount : null,
    minSubtotalPaise: input.minSubtotal,
    startsAt: istToDate(input.startsAt),
    expiresAt: input.expiresAt ? istToDate(input.expiresAt) : null,
    usageLimit: input.usageLimit,
    perUserLimit: input.perUserLimit,
    firstOrderOnly: input.firstOrderOnly,
    isListed: input.isListed,
    isActive: input.isActive,
  };
  try {
    return await prisma.$transaction(async (tx) => {
      let id: string;
      if (input.id) {
        const existing = await tx.coupon.findUnique({ where: { id: input.id }, select: { id: true, code: true, usedCount: true } });
        if (!existing) throw notFound("Coupon");
        const everUsed = existing.usedCount > 0 || (await tx.couponRedemption.count({ where: { couponId: existing.id } })) > 0;
        if (everUsed && existing.code !== data.code) throw new AppError("CONFLICT", "This code has been used, so it can't be renamed. Pause it and create a new one.");
        if (data.usageLimit != null && data.usageLimit < existing.usedCount) {
          throw new AppError("VALIDATION_ERROR", `It has already been used ${existing.usedCount} times. Set the limit to at least that.`, { fields: { usageLimit: [`At least ${existing.usedCount}.`] } });
        }
        await tx.coupon.update({ where: { id: existing.id }, data });
        id = existing.id;
      } else {
        id = (await tx.coupon.create({ data })).id;
      }
      await tx.auditLog.create({
        data: { actorId: adminId, action: input.id ? "coupon.update" : "coupon.create", targetType: "Coupon", targetId: id, metadata: { code: data.code, type: data.type, value: data.value, active: data.isActive } },
      });
      return { id };
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      throw new AppError("CONFLICT", "Another coupon already uses that code.", { fields: { code: ["Already in use."] } });
    }
    throw error;
  }
}

export async function setCouponActive(id: string, isActive: boolean, adminId: string) {
  return prisma.$transaction(async (tx) => {
    const coupon = await tx.coupon.findUnique({ where: { id }, select: { id: true, code: true } });
    if (!coupon) throw notFound("Coupon");
    await tx.coupon.update({ where: { id }, data: { isActive } });
    await tx.auditLog.create({ data: { actorId: adminId, action: isActive ? "coupon.resume" : "coupon.pause", targetType: "Coupon", targetId: id, metadata: { code: coupon.code } } });
    return { isActive };
  });
}

/** Only a coupon that was never used can be deleted; otherwise pause it so history stays. */
export async function deleteCoupon(id: string, adminId: string) {
  return prisma.$transaction(async (tx) => {
    const coupon = await tx.coupon.findUnique({ where: { id }, select: { id: true, code: true } });
    if (!coupon) throw notFound("Coupon");
    if ((await tx.couponRedemption.count({ where: { couponId: id } })) > 0) {
      throw new AppError("CONFLICT", "This coupon has been used, so it can't be deleted. Pause it instead.");
    }
    await tx.coupon.delete({ where: { id } });
    await tx.auditLog.create({ data: { actorId: adminId, action: "coupon.delete", targetType: "Coupon", targetId: id, metadata: { code: coupon.code } } });
  });
}
