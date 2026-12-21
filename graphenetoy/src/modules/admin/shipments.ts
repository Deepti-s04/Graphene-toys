import "server-only";

import type { Prisma, ShipmentStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

import { PAGE_SIZE } from "./guard";

export type ShipmentTab = "all" | "pickup" | "moving" | "problems" | "delivered";

const MOVING: ShipmentStatus[] = ["PICKUP_SCHEDULED", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY"];
const PROBLEMS: ShipmentStatus[] = ["DELIVERY_ATTEMPTED", "NDR", "EXCEPTION", "RTO_INITIATED", "RTO_IN_TRANSIT", "RTO_DELIVERED"];

const whereFor = (tab: ShipmentTab): Prisma.ShipmentWhereInput => {
  const base: Prisma.ShipmentWhereInput = { status: { not: "CANCELLED" }, awbNumber: { not: null } };
  if (tab === "pickup") return { ...base, status: "MANIFESTED", pickupRequests: { none: {} } };
  if (tab === "moving") return { ...base, status: { in: MOVING } };
  if (tab === "problems") return { ...base, status: { in: PROBLEMS } };
  if (tab === "delivered") return { ...base, status: "DELIVERED" };
  return base;
};

export async function listShipments({ tab, page, q }: { tab: ShipmentTab; page: number; q?: string }) {
  const search: Prisma.ShipmentWhereInput = q ? { OR: [{ awbNumber: { contains: q, mode: "insensitive" } }, { order: { orderNumber: { contains: q, mode: "insensitive" } } }] } : {};
  const where: Prisma.ShipmentWhereInput = { AND: [whereFor(tab), search] };
  const [rows, total, all, pickup, moving, problems, delivered] = await Promise.all([
    prisma.shipment.findMany({
      where,
      orderBy: [{ lastEventAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        awbNumber: true,
        status: true,
        lastLocation: true,
        lastEventAt: true,
        expectedDeliveryAt: true,
        createdAt: true,
        order: { select: { id: true, orderNumber: true, paymentMethod: true, totalPaise: true, advancePaise: true, deliveryAddressSnapshot: true, user: { select: { name: true } } } },
      },
    }),
    prisma.shipment.count({ where }),
    prisma.shipment.count({ where: whereFor("all") }),
    prisma.shipment.count({ where: whereFor("pickup") }),
    prisma.shipment.count({ where: whereFor("moving") }),
    prisma.shipment.count({ where: whereFor("problems") }),
    prisma.shipment.count({ where: whereFor("delivered") }),
  ]);
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), counts: { all, pickup, moving, problems, delivered } };
}

/** Parcels booked but not yet collected, for the sidebar badge. */
export const awaitingPickupCount = () => prisma.shipment.count({ where: whereFor("pickup") });
