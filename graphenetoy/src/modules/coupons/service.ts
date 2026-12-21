import "server-only";

import { Prisma, type Coupon } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { LISTABLE_PRODUCT } from "@/modules/catalog/service";
import { AppError } from "@/server/api/errors";

import { checkCoupon, normalizeCouponCode, type CouponShopper } from "./rules";
import type { AppliedCoupon, Offer, WelcomeOffer } from "./types";

/**
 * Coupons (ADR-040). A shopper types a code (or taps an offer); the server re-prices the
 * bag from the database and checks the rules in `rules.ts`. A use is *reserved* when the
 * order is created and given back if that order is cancelled or times out, so two
 * checkouts can't both take the last use (the coupon row is locked while counting).
 */

type Db = Prisma.TransactionClient | typeof prisma;

/** Items subtotal of a bag, from current database prices. Unavailable toys are skipped. */
export async function bagSubtotalPaise(items: { variantId: string; quantity: number }[]): Promise<number> {
  const qty = new Map<string, number>();
  for (const item of items) qty.set(item.variantId, (qty.get(item.variantId) ?? 0) + item.quantity);
  if (qty.size === 0) return 0;
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: [...qty.keys()] }, isActive: true, product: LISTABLE_PRODUCT },
    select: { id: true, sellingPricePaise: true },
  });
  return variants.reduce((sum, variant) => sum + variant.sellingPricePaise * (qty.get(variant.id) ?? 0), 0);
}

async function shopperState(db: Db, userId: string, couponId: string): Promise<CouponShopper> {
  const [uses, placed] = await Promise.all([
    db.couponRedemption.count({ where: { userId, couponId, status: "APPLIED" } }),
    db.order.count({ where: { userId, status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } } }),
  ]);
  return { uses, hasPlacedOrder: placed > 0 };
}

/** Validates a typed code against a subtotal. Throws a friendly error if it can't be used. */
export async function previewCoupon(userId: string, rawCode: string, subtotalPaise: number): Promise<AppliedCoupon> {
  const code = normalizeCouponCode(rawCode);
  const coupon = await prisma.coupon.findUnique({ where: { code } });
  if (!coupon) throw new AppError("VALIDATION_ERROR", "That code isn't valid. Check it and try again.");
  const result = checkCoupon(coupon, subtotalPaise, await shopperState(prisma, userId, coupon.id));
  if (!result.ok) throw new AppError("VALIDATION_ERROR", result.reason);
  return { code: coupon.code, title: coupon.title, discountPaise: result.discountPaise };
}

function toOffer(coupon: Coupon, subtotalPaise: number, shopper: CouponShopper): Offer {
  const result = checkCoupon(coupon, subtotalPaise, shopper);
  return {
    code: coupon.code,
    title: coupon.title,
    description: coupon.description,
    expiresAt: coupon.expiresAt?.toISOString() ?? null,
    minSubtotalPaise: coupon.minSubtotalPaise,
    eligible: result.ok,
    reason: result.ok ? null : result.reason,
    discountPaise: result.ok ? result.discountPaise : 0,
  };
}

/**
 * Offers to show a shopper: listed, live coupons they haven't used up. Eligible ones come
 * first. With a subtotal (checkout) each is checked against that bag; without (account
 * page) minimum-spend rules just read as "needs ₹X".
 */
export async function listOffers(userId: string, subtotalPaise: number | null): Promise<Offer[]> {
  const now = new Date();
  const coupons = await prisma.coupon.findMany({
    where: { isActive: true, isListed: true, startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    orderBy: [{ minSubtotalPaise: "asc" }, { createdAt: "asc" }],
    take: 20,
  });
  if (coupons.length === 0) return [];

  const [applied, placed] = await Promise.all([
    prisma.couponRedemption.groupBy({
      by: ["couponId"],
      where: { userId, status: "APPLIED", couponId: { in: coupons.map((c) => c.id) } },
      _count: { _all: true },
    }),
    prisma.order.count({ where: { userId, status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } } }),
  ]);
  const uses = new Map(applied.map((row) => [row.couponId, row._count._all]));

  const offers = coupons
    .filter((coupon) => (uses.get(coupon.id) ?? 0) < coupon.perUserLimit && !(coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit))
    .filter((coupon) => !(coupon.firstOrderOnly && placed > 0))
    .map((coupon) => {
      const shopper = { uses: uses.get(coupon.id) ?? 0, hasPlacedOrder: placed > 0 };
      // No bag to price (account page): show the offer as available, not as failing the minimum.
      return subtotalPaise == null ? { ...toOffer(coupon, Math.max(coupon.minSubtotalPaise, 1), shopper), discountPaise: 0 } : toOffer(coupon, subtotalPaise, shopper);
    });
  return offers.sort((a, b) => Number(b.eligible) - Number(a.eligible) || b.discountPaise - a.discountPaise);
}

/**
 * Inside the order transaction: lock the coupon, re-check it, record the use and count it.
 * `expectedDiscountPaise` is what the order was priced with; if anything changed since
 * (someone took the last use, it expired) the order isn't created.
 */
export async function redeemCoupon(
  tx: Prisma.TransactionClient,
  args: { userId: string; orderId: string; code: string; subtotalPaise: number; expectedDiscountPaise: number },
): Promise<void> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Coupon" WHERE "code" = ${args.code} FOR UPDATE`;
  const coupon = rows[0] ? await tx.coupon.findUniqueOrThrow({ where: { id: rows[0].id } }) : null;
  const gone = new AppError("CONFLICT", "That coupon is no longer available. Remove it and try again.");
  if (!coupon) throw gone;
  const result = checkCoupon(coupon, args.subtotalPaise, await shopperState(tx, args.userId, coupon.id));
  if (!result.ok || result.discountPaise !== args.expectedDiscountPaise) throw gone;
  await tx.couponRedemption.create({
    data: { couponId: coupon.id, userId: args.userId, orderId: args.orderId, discountPaise: result.discountPaise },
  });
  await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
}

/** The order was cancelled or timed out: give its coupon use back. Safe to call twice. */
export async function releaseCoupon(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  const redemption = await tx.couponRedemption.findUnique({ where: { orderId } });
  if (!redemption || redemption.status !== "APPLIED") return;
  await tx.couponRedemption.update({ where: { id: redemption.id }, data: { status: "RELEASED", releasedAt: new Date() } });
  await tx.coupon.update({ where: { id: redemption.couponId }, data: { usedCount: { decrement: 1 } } });
}

/**
 * A paid order is being confirmed after its stock hold had expired, and its coupon use was given
 * back when the hold expired. Take the use again so the coupon counts the order it discounted.
 * A paid order is honoured even if the coupon's limits have filled in the meantime: the shopper
 * already paid the discounted price. Safe to call twice.
 */
export async function reinstateCoupon(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  const redemption = await tx.couponRedemption.findUnique({ where: { orderId } });
  if (!redemption || redemption.status !== "RELEASED") return;
  await tx.$queryRaw`SELECT "id" FROM "Coupon" WHERE "id" = ${redemption.couponId} FOR UPDATE`;
  await tx.couponRedemption.update({ where: { id: redemption.id }, data: { status: "APPLIED", releasedAt: null } });
  await tx.coupon.update({ where: { id: redemption.couponId }, data: { usedCount: { increment: 1 } } });
}

/**
 * The welcome coupon behind the account page's gift pack: the best live, listed first-order
 * coupon this shopper can still use. Null once they have placed an order, used it up, or
 * there is no such coupon, so the pack never promises something checkout would refuse.
 */
export async function getWelcomeOffer(userId: string): Promise<WelcomeOffer | null> {
  const now = new Date();
  const coupons = await prisma.coupon.findMany({
    where: { isActive: true, isListed: true, firstOrderOnly: true, startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  let best: { coupon: Coupon; discount: number } | null = null;
  for (const coupon of coupons) {
    // Judge it against a typical bag (the minimum spend, or ₹1,000) to rank welcome gifts.
    const probe = Math.max(coupon.minSubtotalPaise, 100_000);
    const result = checkCoupon(coupon, probe, await shopperState(prisma, userId, coupon.id), now);
    if (result.ok && (!best || result.discountPaise > best.discount)) best = { coupon, discount: result.discountPaise };
  }
  if (!best) return null;
  const c = best.coupon;
  return {
    code: c.code,
    title: c.title,
    type: c.type,
    value: c.value,
    maxDiscountPaise: c.maxDiscountPaise,
    minSubtotalPaise: c.minSubtotalPaise,
    expiresAt: c.expiresAt?.toISOString() ?? null,
  };
}
