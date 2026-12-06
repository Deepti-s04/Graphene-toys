import "server-only";

import { prisma } from "@/lib/prisma";

import { PLACED_WHERE } from "./orders";

// Store overview. "Sales" count placed orders that weren't cancelled. Days use India time.

const LOW_STOCK = 5;
const DAY_MS = 86_400_000;

type SalesRow = { day: Date; orders: number; revenue: number };

export async function getDashboard() {
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * DAY_MS);
  const since14 = new Date(now.getTime() - 14 * DAY_MS);
  const since7 = new Date(now.getTime() - 7 * DAY_MS);
  const prev7 = new Date(now.getTime() - 14 * DAY_MS);
  const sold = { ...PLACED_WHERE, status: { notIn: ["PENDING_PAYMENT", "CANCELLED"] as ("PENDING_PAYMENT" | "CANCELLED")[] } };

  const [daily, week, lastWeek, month, toPack, toShip, lowStock, outOfStock, recent, methodSplit, topItems, pendingReviews, customers] =
    await Promise.all([
      prisma.$queryRaw<SalesRow[]>`
        SELECT date_trunc('day', "createdAt" AT TIME ZONE 'Asia/Kolkata') AS day,
               count(*)::int AS orders, COALESCE(sum("totalPaise"), 0)::int AS revenue
        FROM "Order"
        WHERE "createdAt" >= ${since14} AND "status" NOT IN ('PENDING_PAYMENT', 'CANCELLED')
        GROUP BY 1 ORDER BY 1`,
      prisma.order.aggregate({ where: { ...sold, createdAt: { gte: since7 } }, _sum: { totalPaise: true }, _count: { _all: true } }),
      prisma.order.aggregate({
        where: { ...sold, createdAt: { gte: prev7, lt: since7 } },
        _sum: { totalPaise: true },
        _count: { _all: true },
      }),
      prisma.order.aggregate({ where: { ...sold, createdAt: { gte: since30 } }, _sum: { totalPaise: true }, _count: { _all: true } }),
      prisma.order.count({ where: { status: { in: ["CONFIRMED", "PROCESSING"] } } }),
      prisma.order.count({ where: { status: "READY_TO_SHIP" } }),
      prisma.$queryRaw<{ variantId: string; sellable: number; product: string; variant: string | null; sku: string }[]>`
        SELECT i."variantId", (i."onHand" - i."reserved")::int AS sellable, p.name AS product, v.name AS variant, v.sku
        FROM "Inventory" i JOIN "ProductVariant" v ON v.id = i."variantId" JOIN "Product" p ON p.id = v."productId"
        WHERE v."isActive" AND p.status = 'PUBLISHED' AND (i."onHand" - i."reserved") BETWEEN 1 AND ${LOW_STOCK}
        ORDER BY sellable ASC, p.name LIMIT 6`,
      prisma.$queryRaw<{ n: number }[]>`
        SELECT count(*)::int AS n FROM "Inventory" i JOIN "ProductVariant" v ON v.id = i."variantId" JOIN "Product" p ON p.id = v."productId"
        WHERE v."isActive" AND p.status = 'PUBLISHED' AND (i."onHand" - i."reserved") <= 0`,
      prisma.order.findMany({
        where: PLACED_WHERE,
        orderBy: { createdAt: "desc" },
        take: 6,
        select: { id: true, orderNumber: true, status: true, paymentMethod: true, totalPaise: true, createdAt: true, user: { select: { name: true } } },
      }),
      prisma.order.groupBy({ by: ["paymentMethod"], where: { ...sold, createdAt: { gte: since30 } }, _count: { _all: true } }),
      prisma.orderItem.groupBy({
        by: ["productNameSnapshot"],
        where: { order: { ...sold, createdAt: { gte: since30 } } },
        _sum: { quantity: true, lineTotalPaise: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
      prisma.review.count({ where: { createdAt: { gte: since7 } } }),
      prisma.user.count({ where: { createdAt: { gte: since30 } } }),
    ]);

  // Fill the 14-day chart with zero days. Row days come back as UTC midnights of the IST date.
  const byDay = new Map(daily.map((row) => [row.day.toISOString().slice(0, 10), row]));
  const istToday = new Date(now.getTime() + 5.5 * 3_600_000);
  const series = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(istToday.getTime() - (13 - i) * DAY_MS);
    const key = d.toISOString().slice(0, 10);
    const row = byDay.get(key);
    return { key, label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), revenue: row?.revenue ?? 0, orders: row?.orders ?? 0 };
  });
  const today = series[series.length - 1];

  const w = week._sum.totalPaise ?? 0;
  const lw = lastWeek._sum.totalPaise ?? 0;
  return {
    today,
    series,
    week: { revenue: w, orders: week._count._all, change: lw > 0 ? Math.round(((w - lw) / lw) * 100) : null },
    month: { revenue: month._sum.totalPaise ?? 0, orders: month._count._all },
    aov: month._count._all ? Math.round((month._sum.totalPaise ?? 0) / month._count._all) : 0,
    toPack,
    toShip,
    lowStock,
    outOfStock: outOfStock[0]?.n ?? 0,
    recent,
    methodSplit: Object.fromEntries(methodSplit.map((m) => [m.paymentMethod, m._count._all])) as Partial<Record<"ONLINE" | "COD", number>>,
    topItems: topItems.map((t) => ({ name: t.productNameSnapshot, units: t._sum.quantity ?? 0, revenue: t._sum.lineTotalPaise ?? 0 })),
    newReviews: pendingReviews,
    newCustomers: customers,
    lowStockThreshold: LOW_STOCK,
  };
}
