import "server-only";

import type { OrderStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Account overview for the signed-in user (RFC §5.1 DAL). Callers must pass the user id
 * from a verified session (requireUser), never from the request. Private data: never cache.
 */

const ACTIVE_STATUSES: OrderStatus[] = ["CONFIRMED", "PROCESSING", "READY_TO_SHIP", "SHIPPED"];

/**
 * Orders the shopper actually placed: COD orders, and online orders whose payment went
 * through. Checkouts abandoned before paying (pending or expired) aren't orders to them.
 */
const PLACED_ORDER = {
  OR: [{ paymentMethod: "COD" as const, advancePaise: 0 }, { paymentAttempts: { some: { status: { in: ["CAPTURED" as const, "AUTHORIZED" as const] } } } }],
};

export async function getAccountOverview(userId: string) {
  const [orders, orderCount, activeOrderCount, addressCount, defaultAddress] = await Promise.all([
    prisma.order.findMany({
      where: { userId, ...PLACED_ORDER },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalPaise: true,
        createdAt: true,
        items: {
          select: { id: true, productNameSnapshot: true, variantNameSnapshot: true, quantity: true, unitPricePaise: true },
        },
      },
    }),
    prisma.order.count({ where: { userId, ...PLACED_ORDER } }),
    prisma.order.count({ where: { userId, status: { in: ACTIVE_STATUSES } } }),
    prisma.address.count({ where: { userId } }),
    prisma.address.findFirst({
      where: { userId, isDefault: true },
      select: { addressLine1: true, addressLine2: true, city: true, state: true, pincode: true },
    }),
  ]);

  return { orders, orderCount, activeOrderCount, addressCount, defaultAddress };
}

export type AccountOverview = Awaited<ReturnType<typeof getAccountOverview>>;
