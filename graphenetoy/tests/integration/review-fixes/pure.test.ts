import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { trustedCloudinaryPublicId } from "@/lib/cloudinary-id";
import { couponStaysOnError } from "@/modules/coupons/rules";
import { productInputSchema } from "@/modules/admin/product-schema";
import { HAS_SHIPMENT_MESSAGE } from "@/server/services/order-shipments";

describe("#9 Cloudinary ids are only trusted when they match the photo's URL", () => {
  const base = "https://res.cloudinary.com/democloud/image/upload";
  it("accepts our own id, with a version and an extension", () => {
    assert.equal(trustedCloudinaryPublicId(`${base}/v1797138710/graphene-toys/products/ITM0001-photo-1.avif`, "graphene-toys/products/ITM0001-photo-1"), "graphene-toys/products/ITM0001-photo-1");
  });
  it("accepts a transformed URL", () => {
    assert.equal(trustedCloudinaryPublicId(`${base}/f_auto,q_auto/v12/graphene-toys/products/abc.jpg`, "graphene-toys/products/abc"), "graphene-toys/products/abc");
  });
  it("rejects an id that is not in the URL (another file in the account)", () => {
    assert.equal(trustedCloudinaryPublicId(`${base}/v1/graphene-toys/products/mine.jpg`, "graphene-toys/products/someone-elses"), null);
  });
  it("rejects an id outside our product folder, even if it matches the URL", () => {
    assert.equal(trustedCloudinaryPublicId(`${base}/v1/other-folder/secret.jpg`, "other-folder/secret"), null);
    assert.equal(trustedCloudinaryPublicId(`${base}/v1/logo.jpg`, "logo"), null);
  });
  it("rejects path tricks and non-Cloudinary hosts", () => {
    assert.equal(trustedCloudinaryPublicId(`${base}/v1/graphene-toys/products/../secret.jpg`, "graphene-toys/products/../secret"), null);
    assert.equal(trustedCloudinaryPublicId("https://evil.example.com/upload/graphene-toys/products/a.jpg", "graphene-toys/products/a"), null);
    assert.equal(trustedCloudinaryPublicId("http://res.cloudinary.com/x/image/upload/graphene-toys/products/a.jpg", "graphene-toys/products/a"), null);
  });
  it("gives null for nothing claimed", () => {
    assert.equal(trustedCloudinaryPublicId(`${base}/v1/graphene-toys/products/a.jpg`, undefined), null);
    assert.equal(trustedCloudinaryPublicId("not a url", "graphene-toys/products/a"), null);
  });
});

describe("#5 a coupon stays applied when its re-check is only throttled or temporarily failing", () => {
  it("keeps it for throttling and temporary problems", () => {
    for (const code of ["RATE_LIMITED", "SERVICE_UNAVAILABLE", "INTERNAL_ERROR"]) assert.equal(couponStaysOnError(code), true, code);
  });
  it("drops it when the coupon itself is no longer valid", () => {
    for (const code of ["VALIDATION_ERROR", "CONFLICT", "NOT_FOUND"]) assert.equal(couponStaysOnError(code), false, code);
  });
});

describe("#6 a price of ₹0 is rejected", () => {
  const variant = (price: string, mrp = "499") => ({ sku: "AB-1", name: "", mrp, price, isActive: true, stock: 0 });
  const input = (price: string, mrp?: string) => ({
    name: "Test toy", slug: "", description: "A long enough description.", categoryId: "c1", status: "DRAFT", highlights: [], playSteps: [], boxContents: [], safetyNotes: [],
    specifications: [], variants: [variant(price, mrp)], images: [],
  });
  it("accepts a normal price", () => assert.equal(productInputSchema.safeParse(input("499")).success, true));
  it("rejects 0 and 0.00 as the price", () => {
    for (const price of ["0", "0.00", "0.0"]) {
      const result = productInputSchema.safeParse(input(price));
      assert.equal(result.success, false, price);
    }
  });
  it("rejects 0 as the MRP", () => assert.equal(productInputSchema.safeParse(input("499", "0")).success, false));
});

describe("#4 the auto-create step only treats our own 'already has a shipment' wording as a duplicate", () => {
  it("matches our messages", () => {
    assert.ok(HAS_SHIPMENT_MESSAGE.test("This order already has a shipment (AWB 123)."));
    assert.ok(HAS_SHIPMENT_MESSAGE.test("A shipment is already being created for this order. Wait a moment and refresh."));
  });
  it("does not match a Delhivery refusal that happens to contain 'already' or the unconfirmed-booking message", () => {
    assert.ok(!HAS_SHIPMENT_MESSAGE.test("Delhivery didn't create the shipment: pickup already scheduled for this pin. Nothing was booked. Fix the problem and try again."));
    assert.ok(!HAS_SHIPMENT_MESSAGE.test("We couldn't confirm whether Delhivery booked this parcel. Check the Delhivery panel for this order before booking again."));
  });
});
