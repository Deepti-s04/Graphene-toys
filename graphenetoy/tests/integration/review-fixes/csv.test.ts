import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import { prisma } from "@/lib/prisma";
import { importProductsCsv } from "@/modules/admin/bulk";
import { assertLocalDatabase, cleanup, makeFixture, type Fixture } from "../../helpers/fixtures";

let fx: Fixture;
before(async () => { assertLocalDatabase(); fx = await makeFixture(); });
after(async () => { await cleanup(fx); await prisma.$disconnect(); });

// Previews only (apply = false): the import runs in a transaction that is rolled back.
const preview = (csv: string) => importProductsCsv(csv, false, fx.user.id);

describe("#8 CSV import matches SKUs ignoring case", () => {
  it("finds a toy whose SKU is typed in lower case", async () => {
    const report = await preview(`sku,price\n${fx.variant.sku.toLowerCase()},150`);
    assert.deepEqual(report.errors, []);
    assert.equal(report.changed, 1);
  });
  it("finds it in mixed case, and still reports a SKU that really doesn't exist", async () => {
    const mixed = fx.variant.sku.replace(/[A-Z]/g, (c, i) => (i % 2 ? c.toLowerCase() : c));
    const report = await preview(`sku,price\n${mixed},150\nzz-does-not-exist,150`);
    assert.equal(report.errors.length, 1);
    assert.match(report.errors[0].message, /No toy has this SKU/);
    assert.equal(report.changed, 1);
  });
  it("the same SKU in the exact case still works", async () => {
    const report = await preview(`sku,price\n${fx.variant.sku},150`);
    assert.deepEqual(report.errors, []);
  });
});

describe("#6 CSV import refuses a price of ₹0", () => {
  it("rejects 0, 0.00 and a zero MRP, and never touches the price", async () => {
    for (const row of ["0", "0.00"]) {
      const report = await preview(`sku,price\n${fx.variant.sku},${row}`);
      assert.equal(report.errors.length, 1, row);
      assert.match(report.errors[0].message, /above ₹0/);
      assert.equal(report.changed, 0);
    }
    const mrp = await preview(`sku,price,mrp\n${fx.variant.sku},100,0`);
    assert.equal(mrp.errors.length, 1);
    assert.equal((await prisma.productVariant.findUniqueOrThrow({ where: { id: fx.variant.id } })).sellingPricePaise, 100_000);
  });
  it("still accepts a normal price and a blank cell (left alone)", async () => {
    assert.deepEqual((await preview(`sku,price\n${fx.variant.sku},499.50`)).errors, []);
    const blank = await preview(`sku,price,description\n${fx.variant.sku},,A new description for the toy`);
    assert.deepEqual(blank.errors, []);
  });
});
