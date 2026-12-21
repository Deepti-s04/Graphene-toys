import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { prisma } from "@/lib/prisma";
import { productInputSchema } from "@/modules/admin/product-schema";
import { saveProduct, setProductStatus } from "@/modules/admin/products";
import { assertLocalDatabase, cleanup, makeFixture, type Fixture } from "../../helpers/fixtures";

let fx: Fixture;
let uncategorisedId = "";
const statusOf = async () => (await prisma.product.findUniqueOrThrow({ where: { id: fx.product.id } })).status;
const photo = () => prisma.productImage.create({ data: { productId: fx.product.id, imageUrl: "https://res.cloudinary.com/x/image/upload/v1/graphene-toys/products/t.jpg", sortOrder: 0 } });

before(async () => {
  assertLocalDatabase();
  fx = await makeFixture();
  uncategorisedId = (await prisma.category.findFirstOrThrow({ where: { slug: "uncategorised" } })).id;
  await prisma.product.update({ where: { id: fx.product.id }, data: { status: "DRAFT" } });
});
after(async () => {
  await prisma.auditLog.deleteMany({ where: { targetId: fx.product.id } });
  await cleanup(fx);
  await prisma.$disconnect();
});

const refused = (reason: RegExp) => (e: { code?: string; message: string }) => e.code === "CONFLICT" && reason.test(e.message);

describe("the Publish button and the product form apply the same readiness checks as bulk publishing", () => {
  it("refuses a toy with no photo", async () => {
    await assert.rejects(setProductStatus(fx.product.id, "PUBLISHED", fx.user.id), refused(/no photo/));
    assert.equal(await statusOf(), "DRAFT");
  });

  it("refuses the ₹1 placeholder price", async () => {
    await photo();
    await prisma.productVariant.update({ where: { id: fx.variant.id }, data: { sellingPricePaise: 100, mrpPaise: 100 } });
    await assert.rejects(setProductStatus(fx.product.id, "PUBLISHED", fx.user.id), refused(/price not set/));
    assert.equal(await statusOf(), "DRAFT");
    await prisma.productVariant.update({ where: { id: fx.variant.id }, data: { sellingPricePaise: 49_900, mrpPaise: 49_900 } });
  });

  it("refuses a toy still in Uncategorised", async () => {
    const realCategory = fx.product.categoryId;
    await prisma.product.update({ where: { id: fx.product.id }, data: { categoryId: uncategorisedId } });
    await assert.rejects(setProductStatus(fx.product.id, "PUBLISHED", fx.user.id), refused(/uncategorised/));
    assert.equal(await statusOf(), "DRAFT");
    await prisma.product.update({ where: { id: fx.product.id }, data: { categoryId: realCategory } });
  });

  it("refuses a toy with no active option", async () => {
    await prisma.productVariant.update({ where: { id: fx.variant.id }, data: { isActive: false } });
    await assert.rejects(setProductStatus(fx.product.id, "PUBLISHED", fx.user.id), refused(/no active option/));
    await prisma.productVariant.update({ where: { id: fx.variant.id }, data: { isActive: true } });
  });

  it("saving the product form as Published is refused too, and nothing is saved", async () => {
    await prisma.productVariant.update({ where: { id: fx.variant.id }, data: { sellingPricePaise: 100, mrpPaise: 100 } });
    const input = productInputSchema.parse({
      id: fx.product.id, name: "Renamed by the form", slug: fx.product.slug, description: "A long enough description.", categoryId: fx.product.categoryId, status: "PUBLISHED",
      highlights: [], playSteps: [], boxContents: [], safetyNotes: [], specifications: [],
      variants: [{ id: fx.variant.id, sku: fx.variant.sku, name: "", mrp: "1", price: "1", isActive: true, stock: 0 }],
      images: [],
    });
    await assert.rejects(saveProduct(input, fx.user.id), refused(/can't be published yet/));
    const row = await prisma.product.findUniqueOrThrow({ where: { id: fx.product.id } });
    assert.equal(row.status, "DRAFT");
    assert.notEqual(row.name, "Renamed by the form", "the whole save was rolled back");
    await prisma.productVariant.update({ where: { id: fx.variant.id }, data: { sellingPricePaise: 49_900, mrpPaise: 49_900 } });
  });

  it("publishes a toy that has an option, a real price, a photo and a category", async () => {
    try {
      await setProductStatus(fx.product.id, "PUBLISHED", fx.user.id);
    } catch (error) {
      // Only the page-cache refresh at the very end can fail here (no Next request); it runs after the save.
      assert.ok(!(error as { code?: string }).code, `unexpected app error: ${(error as Error).message}`);
    }
    assert.equal(await statusOf(), "PUBLISHED");
    assert.equal(await prisma.auditLog.count({ where: { targetId: fx.product.id, action: "product.published" } }), 1);
  });

  it("unpublishing (back to draft) is never blocked", async () => {
    try {
      await setProductStatus(fx.product.id, "DRAFT", fx.user.id);
    } catch (error) {
      assert.ok(!(error as { code?: string }).code);
    }
    assert.equal(await statusOf(), "DRAFT");
  });
});
