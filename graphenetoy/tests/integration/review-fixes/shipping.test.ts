// Run with: --require ./tests/helpers/fake-delhivery-env.cjs (see package.json "test:review").
// That preload points every Delhivery setting at a fake server before the app reads them.
import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";

import { prisma } from "@/lib/prisma";
import { createShipmentForOrder, settleFailedBooking } from "@/modules/shipping/service";
import { DelhiveryError, createShipment, findAwbByReference } from "@/server/providers/delhivery";
import { HAS_SHIPMENT_MESSAGE } from "@/server/services/order-shipments";
import { assertLocalDatabase, cleanup, makeFixture, type Fixture } from "../../helpers/fixtures";

const realFetch = globalThis.fetch;
before(() => {
  // Never let these tests reach the real Delhivery (which would book real parcels).
  assert.equal(process.env.DELHIVERY_BASE_URL, "https://delhivery.test", "run with the fake-delhivery-env preload");
});
const reply = (status: number, body: unknown) => async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
afterEach(() => { globalThis.fetch = realFetch; });

describe("#4 which booking failures prove nothing was booked", () => {
  it("a 4xx from Delhivery is a clear refusal", async () => {
    globalThis.fetch = reply(400, { error: "bad pin" }) as never;
    await assert.rejects(createShipment({}), (e: unknown) => e instanceof DelhiveryError && e.definite === true && e.status === 400);
  });
  it("a 5xx is NOT proof (it may have been processed)", async () => {
    globalThis.fetch = reply(502, "bad gateway") as never;
    await assert.rejects(createShipment({}), (e: unknown) => e instanceof DelhiveryError && e.definite === false && e.status === 502);
  });
  it("a 408 timeout reply is not a refusal either", async () => {
    globalThis.fetch = reply(408, "") as never;
    await assert.rejects(createShipment({}), (e: unknown) => e instanceof DelhiveryError && e.definite === false);
  });
  it("a reply that says 'not created' is a clear refusal", async () => {
    globalThis.fetch = reply(200, { success: false, packages: [{ status: "Fail", remarks: ["Invalid pin"] }] }) as never;
    await assert.rejects(createShipment({}), (e: unknown) => e instanceof DelhiveryError && e.definite === true);
  });
  it("a timeout or dropped connection is not a DelhiveryError at all (so it is unclear)", async () => {
    globalThis.fetch = (async () => { throw new DOMException("The operation timed out", "TimeoutError"); }) as never;
    await assert.rejects(createShipment({}), (e: unknown) => !(e instanceof DelhiveryError));
  });
  it("an unreadable 200 reply is unclear, not a refusal", async () => {
    globalThis.fetch = reply(200, { surprise: true, packages: "nope" }) as never;
    await assert.rejects(createShipment({}), (e: unknown) => !(e instanceof DelhiveryError));
  });
  it("a good reply returns the AWB", async () => {
    globalThis.fetch = reply(200, { success: true, packages: [{ status: "Success", waybill: "AWB123" }] }) as never;
    assert.deepEqual(await createShipment({}), { awb: "AWB123" });
  });
});

describe("#4 looking a parcel up by our order number", () => {
  it("finds an existing AWB", async () => {
    globalThis.fetch = reply(200, { ShipmentData: [{ Shipment: { AWB: "AWB999" } }] }) as never;
    assert.equal(await findAwbByReference("GT-1"), "AWB999");
  });
  it("says null when Delhivery has no such parcel", async () => {
    globalThis.fetch = reply(200, { ShipmentData: [] }) as never;
    assert.equal(await findAwbByReference("GT-1"), null);
  });
  it("throws (never 'not found') when it can't tell", async () => {
    globalThis.fetch = reply(200, { Error: "unexpected" }) as never;
    await assert.rejects(findAwbByReference("GT-1"));
    globalThis.fetch = reply(500, "") as never;
    await assert.rejects(findAwbByReference("GT-1"));
  });
});

describe("#4 settling a failed booking never books twice", () => {
  let fx: Fixture;
  let orderId = "";
  let orderNumber = "";
  before(async () => {
    assertLocalDatabase();
    fx = await makeFixture();
    orderNumber = `GT000000-${fx.tag.slice(2, 8).toUpperCase().padEnd(6, "X")}`;
    const order = await prisma.order.create({
      data: { orderNumber, userId: fx.user.id, status: "CONFIRMED", paymentMethod: "COD", subtotalPaise: 100_000, totalPaise: 100_000, deliveryAddressSnapshot: {} },
    });
    orderId = order.id;
  });
  after(async () => {
    await prisma.auditLog.deleteMany({ where: { targetId: orderId, action: { in: ["shipment.recovered", "shipment.unconfirmed"] } } }).catch(() => {});
    await cleanup(fx);
    await prisma.$disconnect();
  });
  const placeholder = () => prisma.shipment.create({ data: { orderId, providerReference: orderNumber, pickupLocationName: "Test", status: "CREATED" } });
  const status = async (id: string) => prisma.shipment.findUniqueOrThrow({ where: { id } });
  const never = async () => { throw new Error("lookup must not be called for a clear refusal"); };

  it("a clear refusal cancels the placeholder without looking anything up", async () => {
    const p = await placeholder();
    await assert.rejects(
      settleFailedBooking(new DelhiveryError("Delhivery rejected the shipment: 400", 400, true), p.id, orderId, orderNumber, never),
      (e: { code?: string; message: string }) => e.code === "CONFLICT" && /Nothing was booked/.test(e.message) && !HAS_SHIPMENT_MESSAGE.test(e.message),
    );
    assert.equal((await status(p.id)).status, "CANCELLED");
  });

  it("a timeout where Delhivery DID book it: the AWB is recovered, nothing is cancelled, no second booking", async () => {
    const p = await placeholder();
    const awb = await settleFailedBooking(new DOMException("timed out", "TimeoutError"), p.id, orderId, orderNumber, async () => "AWB-RECOVERED");
    assert.equal(awb, "AWB-RECOVERED");
    assert.notEqual((await status(p.id)).status, "CANCELLED");
    assert.equal(await prisma.auditLog.count({ where: { targetId: orderId, action: "shipment.recovered" } }), 1);
    await prisma.shipment.delete({ where: { id: p.id } });
  });

  it("a 5xx where Delhivery has no parcel: safe to cancel, and a temporary error so it is retried", async () => {
    const p = await placeholder();
    await assert.rejects(
      settleFailedBooking(new DelhiveryError("Delhivery rejected the shipment: 503", 503, false), p.id, orderId, orderNumber, async () => null),
      (e: { code?: string }) => e.code === "SERVICE_UNAVAILABLE",
    );
    assert.equal((await status(p.id)).status, "CANCELLED");
  });

  it("when it can't tell, the placeholder stays, the order is flagged, and it is NOT retried automatically", async () => {
    const p = await placeholder();
    await assert.rejects(
      settleFailedBooking(new Error("socket hang up"), p.id, orderId, orderNumber, async () => { throw new Error("lookup down"); }),
      (e: { code?: string; message: string }) => e.code === "CONFLICT" && !HAS_SHIPMENT_MESSAGE.test(e.message) && /Check the Delhivery panel/.test(e.message),
    );
    const row = await status(p.id);
    assert.notEqual(row.status, "CANCELLED", "kept, so nothing else books while it is unresolved");
    assert.match(row.lastProviderStatus ?? "", /^UNCONFIRMED/);
    assert.equal(await prisma.auditLog.count({ where: { targetId: orderId, action: "shipment.unconfirmed" } }), 1);
    await prisma.shipment.delete({ where: { id: p.id } });
  });

  it("a 'duplicate order' refusal means it was booked: the AWB is found, not reported as a failure", async () => {
    const p = await placeholder();
    const awb = await settleFailedBooking(new DelhiveryError("Delhivery didn't create the shipment: Duplicate order id", undefined, true), p.id, orderId, orderNumber, async () => "AWB-DUP");
    assert.equal(awb, "AWB-DUP");
    assert.notEqual((await status(p.id)).status, "CANCELLED");
    await prisma.shipment.delete({ where: { id: p.id } });
  });
});

describe("#4 end to end: a booking whose answer is lost never ends in two parcels", () => {
  let fx: Fixture;
  before(async () => { assertLocalDatabase(); fx = await makeFixture(); });
  after(async () => {
    await prisma.auditLog.deleteMany({ where: { action: { in: ["shipment.recovered", "shipment.unconfirmed", "shipment.create"] }, metadata: { path: ["orderNumber"], string_starts_with: "GT000000-E" } } }).catch(() => {});
    await cleanup(fx);
    await prisma.$disconnect();
  });

  async function confirmedOrder(code: string) {
    const order = await prisma.order.create({
      data: {
        orderNumber: `GT000000-E${code}`, userId: fx.user.id, status: "CONFIRMED", paymentMethod: "COD", subtotalPaise: 100_000, totalPaise: 100_000,
        deliveryAddressSnapshot: { fullName: "Test Shopper", phone: "9999999999", line1: "1 Test Street", line2: null, landmark: null, city: "Delhi", state: "Delhi", pincode: "110001" },
        items: { create: [{ variantId: fx.variant.id, productNameSnapshot: "Test toy", skuSnapshot: "ZZ-1", unitPricePaise: 100_000, quantity: 1, taxClassSnapshot: "STANDARD", taxPaise: 0, lineTotalPaise: 100_000 }] },
      },
    });
    return order;
  }

  /** A pretend Delhivery: counts the booking calls and answers each endpoint from the given behaviours. */
  function fakeDelhivery(behaviour: { create: () => Response | Promise<Response>; lookup: () => Response | Promise<Response> }) {
    const calls = { create: 0, lookup: 0 };
    globalThis.fetch = (async (input: Request | URL | string) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
      assert.equal(url.hostname, "delhivery.test", `unexpected request to ${url.hostname}`);
      if (url.pathname.startsWith("/c/api/pin-codes")) return new Response(JSON.stringify({ delivery_codes: [{ postal_code: { cod: "Y", pre_paid: "Y", city: "Delhi" } }] }), { status: 200 });
      if (url.pathname.startsWith("/api/cmu/create")) { calls.create++; return behaviour.create(); }
      if (url.pathname.startsWith("/api/v1/packages")) { calls.lookup++; return behaviour.lookup(); }
      if (url.pathname.startsWith("/api/p/packing_slip")) return new Response(JSON.stringify({ packages: [{ pdf_download_link: "https://label.test/x.pdf" }] }), { status: 200 });
      return new Response("not found", { status: 404 });
    }) as never;
    return calls;
  }
  const timeout = () => { throw new DOMException("The operation timed out", "TimeoutError"); };

  it("the answer was lost but Delhivery had booked it: the parcel is recorded once, a retry books nothing", async () => {
    const order = await confirmedOrder("AAAAA");
    const calls = fakeDelhivery({ create: timeout, lookup: () => new Response(JSON.stringify({ ShipmentData: [{ Shipment: { AWB: "AWB-LOST-REPLY" } }] }), { status: 200 }) });

    const result = await createShipmentForOrder(order.id, null);
    assert.equal(result.mode, "live");
    assert.equal(result.mode === "live" && result.awb, "AWB-LOST-REPLY");
    const shipments = await prisma.shipment.findMany({ where: { orderId: order.id } });
    assert.equal(shipments.length, 1);
    assert.equal(shipments[0].awbNumber, "AWB-LOST-REPLY");
    assert.equal(shipments[0].status, "MANIFESTED");

    // Inngest retries the step. It must not book again.
    await assert.rejects(createShipmentForOrder(order.id, null), (e: { message: string }) => HAS_SHIPMENT_MESSAGE.test(e.message));
    assert.equal(calls.create, 1, "Delhivery was asked to book exactly once");
  });

  it("the answer was lost and we can't tell: the order is flagged and no second booking is attempted", async () => {
    const order = await confirmedOrder("BBBBB");
    const calls = fakeDelhivery({ create: timeout, lookup: () => new Response("oops", { status: 500 }) });

    await assert.rejects(createShipmentForOrder(order.id, null), (e: { code?: string }) => e.code === "CONFLICT");
    const [placeholder] = await prisma.shipment.findMany({ where: { orderId: order.id } });
    assert.notEqual(placeholder.status, "CANCELLED");
    assert.match(placeholder.lastProviderStatus ?? "", /UNCONFIRMED/);

    // A retry right away (the Inngest step, or an admin double click) is refused, not booked again.
    await assert.rejects(createShipmentForOrder(order.id, null), (e: { message: string }) => HAS_SHIPMENT_MESSAGE.test(e.message));
    assert.equal(calls.create, 1);
    assert.equal(await prisma.auditLog.count({ where: { targetId: order.id, action: "shipment.unconfirmed" } }), 1);
  });

  it("Delhivery had not booked it (lookup finds nothing): the placeholder is cancelled and a retry books it", async () => {
    const order = await confirmedOrder("CCCCC");
    let attempt = 0;
    const calls = fakeDelhivery({
      create: () => (++attempt === 1 ? new Response("bad gateway", { status: 502 }) : new Response(JSON.stringify({ success: true, packages: [{ status: "Success", waybill: "AWB-SECOND-TRY" }] }), { status: 200 })),
      lookup: () => new Response(JSON.stringify({ ShipmentData: [] }), { status: 200 }),
    });
    await assert.rejects(createShipmentForOrder(order.id, null), (e: { code?: string }) => e.code === "SERVICE_UNAVAILABLE");
    const result = await createShipmentForOrder(order.id, null);
    assert.equal(result.mode === "live" && result.awb, "AWB-SECOND-TRY");
    assert.equal(calls.create, 2);
    const live = (await prisma.shipment.findMany({ where: { orderId: order.id } })).filter((s) => s.status !== "CANCELLED");
    assert.equal(live.length, 1);
  });
});
