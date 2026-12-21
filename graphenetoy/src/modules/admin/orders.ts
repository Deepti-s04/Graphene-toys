import "server-only";

import type { OrderStatus, Prisma } from "@/generated/prisma/client";
import { sortedBy } from "@/lib/lock-order";
import { prisma } from "@/lib/prisma";
import { AppError, notFound } from "@/server/api/errors";

import { releaseCoupon } from "@/modules/coupons/service";
import { restockGiftStock } from "@/modules/gift-pack/service";

import { PAGE_SIZE } from "./guard";

// Admin order management. Order, payment and shipment have separate state machines
// (RFC §6.8): this moves the order's own status only. Shipments (Delhivery) plug in later.

/** Orders that count as placed: COD, or online with an authorized/captured payment. */
export const PLACED_WHERE: Prisma.OrderWhereInput = {
  status: { notIn: ["PENDING_PAYMENT"] },
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  READY_TO_SHIP: "Ready to ship",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return requested",
  RETURNED: "Returned",
};

/** The one forward step an admin can take from each status (plus cancel, handled separately). */
export const NEXT_STATUS: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  CONFIRMED: { to: "PROCESSING", label: "Start processing" },
  PROCESSING: { to: "READY_TO_SHIP", label: "Mark ready to ship" },
  READY_TO_SHIP: { to: "SHIPPED", label: "Mark shipped" },
  SHIPPED: { to: "DELIVERED", label: "Mark delivered" },
};

export const CANCELLABLE: OrderStatus[] = ["CONFIRMED", "PROCESSING", "READY_TO_SHIP"];

export type OrderListQuery = {
  status?: OrderStatus | "ALL" | "ABANDONED";
  q?: string;
  page: number;
  payment?: "COD" | "ONLINE";
  period?: "today" | "7d" | "30d";
};

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
/** Start of the period in UTC; "today" means today in India. */
function periodStart(period: NonNullable<OrderListQuery["period"]>): Date {
  const now = Date.now();
  if (period === "7d") return new Date(now - 7 * 86_400_000);
  if (period === "30d") return new Date(now - 30 * 86_400_000);
  return new Date(Math.floor((now + IST_OFFSET_MS) / 86_400_000) * 86_400_000 - IST_OFFSET_MS);
}

export async function listOrders({ status = "ALL", q, page, payment, period }: OrderListQuery) {
  const where: Prisma.OrderWhereInput = {
    ...(payment ? { paymentMethod: payment } : {}),
    ...(period ? { createdAt: { gte: periodStart(period) } } : {}),
    ...(status === "ALL" ? PLACED_WHERE : status === "ABANDONED" ? { status: "PENDING_PAYMENT" } : { status }),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { user: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, counts] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentMethod: true,
        totalPaise: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<Record<OrderStatus, number>>;
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), byStatus };
}

export async function getOrderForAdmin(id: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phoneNumber: true } },
      items: { orderBy: { createdAt: "asc" } },
      paymentAttempts: { orderBy: { createdAt: "desc" }, include: { refunds: true } },
      shipments: { orderBy: { createdAt: "desc" }, include: { events: { orderBy: { eventTime: "desc" }, take: 40 } } },
    },
  });
  if (!order) return null;
  const history = await prisma.auditLog.findMany({
    where: { targetType: "Order", targetId: id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { actor: { select: { name: true } } },
  });
  return { order, history };
}

type Tx = Prisma.TransactionClient;

/** Gives committed stock back when an order is cancelled before it ships. */
async function restock(tx: Tx, orderId: string, adminId: string) {
  const reservations = await tx.inventoryReservation.findMany({ where: { orderId } }).then(sortedBy("variantId"));
  for (const reservation of reservations) {
    if (reservation.status === "COMMITTED") {
      await tx.$executeRaw`
        UPDATE "Inventory" SET "onHand" = "onHand" + ${reservation.quantity},
          "version" = "version" + 1, "updatedAt" = now()
        WHERE "variantId" = ${reservation.variantId}`;
      await tx.inventoryMovement.create({
        data: {
          variantId: reservation.variantId,
          delta: reservation.quantity,
          reason: "order_cancelled",
          actorId: adminId,
          referenceType: "Order",
          referenceId: orderId,
        },
      });
    } else if (reservation.status === "ACTIVE") {
      await tx.$executeRaw`
        UPDATE "Inventory" SET "reserved" = GREATEST("reserved" - ${reservation.quantity}, 0),
          "version" = "version" + 1, "updatedAt" = now()
        WHERE "variantId" = ${reservation.variantId}`;
      await tx.inventoryReservation.update({
        where: { id: reservation.id },
        data: { status: "RELEASED", releasedAt: new Date() },
      });
    }
  }
  await restockGiftStock(tx, orderId);
}

/** Moves an order one step forward, or cancels it. Locks the row so two admins can't race. */
export async function changeOrderStatus(orderId: string, to: OrderStatus, adminId: string, reason?: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { paymentAttempts: { select: { status: true } } },
    });
    if (!order) throw notFound("Order");

    if (to === "CANCELLED") {
      if (!CANCELLABLE.includes(order.status)) {
        throw new AppError("CONFLICT", `A ${STATUS_LABEL[order.status].toLowerCase()} order can't be cancelled here.`);
      }
      const paid = order.paymentAttempts.some((p) => p.status === "CAPTURED" || p.status === "AUTHORIZED");
      if (paid) {
        throw new AppError(
          "CONFLICT",
          "This order was paid online. Cancelling needs a refund, which isn't built yet: refund it in the Razorpay dashboard, then cancel.",
        );
      }
      const booked = await tx.shipment.findFirst({ where: { orderId, status: { not: "CANCELLED" }, awbNumber: { not: null } }, select: { awbNumber: true } });
      if (booked) {
        throw new AppError("CONFLICT", `This order already has a Delhivery shipment (AWB ${booked.awbNumber}). Cancel that shipment in the Delhivery panel first, then cancel the order.`);
      }
      if (!reason?.trim()) throw new AppError("VALIDATION_ERROR", "Give a reason for cancelling.");
      await restock(tx, orderId, adminId);
      await releaseCoupon(tx, orderId);
    } else if (NEXT_STATUS[order.status]?.to !== to) {
      throw new AppError("CONFLICT", `An order can't go from ${STATUS_LABEL[order.status]} to ${STATUS_LABEL[to]}.`);
    }

    await tx.order.update({ where: { id: orderId }, data: { status: to } });
    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: `order.${to.toLowerCase()}`,
        targetType: "Order",
        targetId: orderId,
        reason: reason?.trim() || null,
        metadata: { from: order.status, to },
      },
    });
    return { status: to };
  });
}
