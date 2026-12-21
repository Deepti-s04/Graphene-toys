import { prisma } from "@/lib/prisma";

/**
 * Throwaway rows for the integration tests. Every test file refuses to run against anything but a
 * local database (these tests create and delete orders), and removes what it made.
 */
export function assertLocalDatabase() {
  const host = new URL(process.env.DATABASE_URL ?? "postgresql://missing/").hostname;
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error(`Refusing to run integration tests against ${host}. Point DATABASE_URL at a local database.`);
  }
}

const rand = () => Math.random().toString(36).slice(2, 8);

export type Fixture = Awaited<ReturnType<typeof makeFixture>>;

/** A shopper with an address, one published toy with stock, and (optionally) a coupon. */
export async function makeFixture(options: { stock?: number; coupon?: boolean } = {}) {
  const tag = `zz${rand()}`;
  const category = await prisma.category.findFirstOrThrow({ where: { slug: { not: "uncategorised" }, isActive: true } });
  const user = await prisma.user.create({
    data: { id: `u_${tag}`, name: "Test Shopper", email: `${tag}@graphene-test.test`, emailVerified: true },
  });
  const address = await prisma.address.create({
    data: {
      userId: user.id, recipientName: "Test Shopper", phone: "9999999999", addressLine1: "1 Test Street", city: "Delhi", state: "Delhi", pincode: "110001", isDefault: true,
    },
  });
  const product = await prisma.product.create({
    data: {
      name: `Test toy ${tag}`, slug: `test-toy-${tag}`, description: "A toy used by the automated tests.", categoryId: category.id, status: "PUBLISHED", publishedAt: new Date(),
      highlights: [], playSteps: [], boxContents: [], safetyNotes: [], specifications: [],
    },
  });
  const variant = await prisma.productVariant.create({
    data: { productId: product.id, sku: `ZZ-${tag.toUpperCase()}`, mrpPaise: 100_000, sellingPricePaise: 100_000, isActive: true },
  });
  await prisma.inventory.create({ data: { variantId: variant.id, onHand: options.stock ?? 5 } });
  const coupon = options.coupon
    ? await prisma.coupon.create({
        data: { code: `ZZ${tag.toUpperCase()}`, title: "Test coupon", description: "Test", type: "FLAT", value: 10_000, perUserLimit: 1, minSubtotalPaise: 0, isListed: false },
      })
    : null;
  return { tag, user, address, product, variant, coupon };
}

export async function stockOf(variantId: string) {
  const inv = await prisma.inventory.findUniqueOrThrow({ where: { variantId } });
  return { onHand: inv.onHand, reserved: inv.reserved };
}

/** Deletes everything a fixture (and the orders made with it) created. */
export async function cleanup(fx: Fixture) {
  const orders = await prisma.order.findMany({ where: { userId: fx.user.id }, select: { id: true } });
  const orderIds = orders.map((o) => o.id);
  await prisma.shipment.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.couponRedemption.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.inventoryReservation.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.orderGiftItem.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.paymentAttempt.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.outboxEvent.deleteMany({ where: { aggregateId: { in: orderIds } } });
  await prisma.notification.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
  await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
  await prisma.inventoryMovement.deleteMany({ where: { variantId: fx.variant.id } });
  await prisma.inventory.deleteMany({ where: { variantId: fx.variant.id } });
  await prisma.productVariant.deleteMany({ where: { id: fx.variant.id } });
  await prisma.productImage.deleteMany({ where: { productId: fx.product.id } });
  await prisma.product.deleteMany({ where: { id: fx.product.id } });
  if (fx.coupon) await prisma.coupon.deleteMany({ where: { id: fx.coupon.id } });
  await prisma.address.deleteMany({ where: { userId: fx.user.id } });
  await prisma.user.deleteMany({ where: { id: fx.user.id } });
}
