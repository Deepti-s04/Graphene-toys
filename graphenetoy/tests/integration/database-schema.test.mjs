import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

const repoRoot = path.resolve(import.meta.dirname, "../..");
const migrationsRoot = path.join(repoRoot, "prisma/migrations");

const EXPECTED_MIGRATIONS = [
  "001_auth",
  "002_customer",
  "003_catalog_taxonomy",
  "004_catalog_products",
  "005_inventory",
  "006_cart",
  "007_orders",
  "008_reservations",
  "009_payments",
  "010_shipping",
  "011_operations",
  "012_search_and_constraints",
  "013_phone_number",
  "014_checkout",
  "015_reviews_and_product_details",
  "016_kid_profiles",
  "017_kid_gender",
  "018_fuzzy_search",
  "019_coupons",
  "020_coupon_utc_defaults",
  "021_cod_advance",
  "022_shipment_tracking",
  "023_gift_pack_stock",
  "024_amazon_asin",
];

describe("GrapheneToy PostgreSQL schema & migrations (TSE-DB-001)", () => {
  /** @type {PGlite} */
  let db;

  before(async () => {
    // 018_fuzzy_search needs pg_trgm.
    db = new PGlite({ extensions: { pg_trgm } });
    await db.waitReady;

    const dirs = fs
      .readdirSync(migrationsRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    assert.deepEqual(dirs, EXPECTED_MIGRATIONS);

    for (const dir of dirs) {
      const sql = fs.readFileSync(path.join(migrationsRoot, dir, "migration.sql"), "utf8");
      await db.exec(sql);
    }
  });

  after(async () => {
    await db.close();
  });

  it("creates all expected tables and preserves Better Auth role default", async () => {
    await db.query(
      `INSERT INTO "user" ("id", "name", "email", "updatedAt") VALUES ($1, $2, $3, NOW())`,
      ["usr_1", "Asha Rao", "asha@example.com"],
    );

    const res = await db.query(`SELECT "role", "emailVerified", "banned" FROM "user" WHERE "id" = $1`, [
      "usr_1",
    ]);
    assert.equal(res.rows[0].role, "customer");
    assert.equal(res.rows[0].emailVerified, false);
    assert.equal(res.rows[0].banned, false);
  });

  it("enforces CustomerProfile 1:1 and Address partial unique default index", async () => {
    await db.query(
      `INSERT INTO "CustomerProfile" ("id", "userId", "phone", "updatedAt") VALUES ($1, $2, $3, NOW())`,
      ["prof_1", "usr_1", "+919876543210"],
    );

    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "CustomerProfile" ("id", "userId", "updatedAt") VALUES ($1, $2, NOW())`,
          ["prof_2", "usr_1"],
        ),
      /unique|duplicate key/i,
    );

    // Allows multiple non-default addresses for the same user
    await db.query(
      `INSERT INTO "Address" ("id", "userId", "recipientName", "phone", "addressLine1", "city", "state", "pincode", "isDefault", "updatedAt")
       VALUES ('addr_1', 'usr_1', 'Asha', '9876543210', '12 MG Road', 'Bengaluru', 'KA', '560001', false, NOW()),
              ('addr_2', 'usr_1', 'Asha', '9876543210', '44 Indiranagar', 'Bengaluru', 'KA', '560038', false, NOW())`,
    );

    // Allows one default address
    await db.query(
      `INSERT INTO "Address" ("id", "userId", "recipientName", "phone", "addressLine1", "city", "state", "pincode", "isDefault", "updatedAt")
       VALUES ('addr_def_1', 'usr_1', 'Asha', '9876543210', '99 Koramangala', 'Bengaluru', 'KA', '560034', true, NOW())`,
    );

    // Rejects a second default address for the same user
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "Address" ("id", "userId", "recipientName", "phone", "addressLine1", "city", "state", "pincode", "isDefault", "updatedAt")
           VALUES ('addr_def_2', 'usr_1', 'Asha', '9876543210', '100 HSR', 'Bengaluru', 'KA', '560102', true, NOW())`,
        ),
      /Address_userId_default_unique_idx|unique|duplicate key/i,
    );
  });

  it("enforces catalog constraints, unique slugs/SKUs, and full-text search", async () => {
    await db.query(
      `INSERT INTO "Category" ("id", "name", "slug", "updatedAt") VALUES ('cat_1', 'Educational Toys', 'educational-toys', NOW())`,
    );

    // Rejects self-parenting category
    await assert.rejects(
      () =>
        db.query(`UPDATE "Category" SET "parentId" = 'cat_1' WHERE "id" = 'cat_1'`),
      /Category_no_self_parent_chk/i,
    );

    await db.query(
      `INSERT INTO "Brand" ("id", "name", "slug", "updatedAt") VALUES ('brand_1', 'Graphene Labs', 'graphene-labs', NOW())`,
    );

    // Rejects invalid age range (ageMin > ageMax)
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "Product" ("id", "name", "slug", "description", "categoryId", "brandId", "ageMin", "ageMax", "status", "updatedAt")
           VALUES ('prod_bad', 'Bad Age Toy', 'bad-age-toy', 'Desc', 'cat_1', 'brand_1', 10, 5, 'PUBLISHED', NOW())`,
        ),
      /Product_age_range_chk/i,
    );

    await db.query(
      `INSERT INTO "Product" ("id", "name", "slug", "description", "shortDescription", "categoryId", "brandId", "ageMin", "ageMax", "status", "updatedAt")
       VALUES ('prod_1', 'Solar Circuit Explorer Kit', 'solar-circuit-explorer', 'Hands-on solar electronics lab', '24-experiment STEM kit', 'cat_1', 'brand_1', 7, 13, 'PUBLISHED', NOW())`,
    );

    // Rejects negative paise prices
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "ProductVariant" ("id", "productId", "sku", "mrpPaise", "sellingPricePaise", "updatedAt")
           VALUES ('var_bad', 'prod_1', 'SKU-BAD', -100, 500, NOW())`,
        ),
      /ProductVariant_mrpPaise_nonneg_chk/i,
    );

    await db.query(
      `INSERT INTO "ProductVariant" ("id", "productId", "sku", "name", "mrpPaise", "sellingPricePaise", "updatedAt")
       VALUES ('var_1', 'prod_1', 'GT-SOLAR-01', 'Standard', 199900, 149900, NOW())`,
    );

    // Unique SKU
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "ProductVariant" ("id", "productId", "sku", "name", "mrpPaise", "sellingPricePaise", "updatedAt")
           VALUES ('var_dup', 'prod_1', 'GT-SOLAR-01', 'Dup', 199900, 149900, NOW())`,
        ),
      /unique|duplicate key/i,
    );

    // Verify GIN search indexes exist
    const ginIndexes = await db.query(
      `SELECT indexname FROM pg_indexes WHERE indexname IN ('Product_search_gin_idx', 'Brand_name_search_gin_idx', 'Category_name_search_gin_idx') ORDER BY indexname`,
    );
    assert.deepEqual(
      ginIndexes.rows.map((r) => r.indexname),
      ["Brand_name_search_gin_idx", "Category_name_search_gin_idx", "Product_search_gin_idx"],
    );

    // Full-text search matches weighted expression
    const fts = await db.query(
      `SELECT "id" FROM "Product"
       WHERE (
         setweight(to_tsvector('english', coalesce("name", '')), 'A') ||
         setweight(to_tsvector('english', coalesce("shortDescription", '')), 'B') ||
         setweight(to_tsvector('english', coalesce("description", '')), 'C')
       ) @@ websearch_to_tsquery('english', 'solar circuit')`,
    );
    assert.equal(fts.rows.length, 1);
    assert.equal(fts.rows[0].id, "prod_1");
  });

  it("enforces inventory invariants and allows only one concurrent last-unit reservation", async () => {
    await db.query(
      `INSERT INTO "Inventory" ("id", "variantId", "onHand", "reserved", "version", "updatedAt")
       VALUES ('inv_1', 'var_1', 1, 0, 0, NOW())`,
    );

    // Rejects reserved > onHand
    await assert.rejects(
      () => db.query(`UPDATE "Inventory" SET "reserved" = 2 WHERE "id" = 'inv_1'`),
      /Inventory_reserved_lte_onHand_chk/i,
    );

    // Rejects negative onHand
    await assert.rejects(
      () => db.query(`UPDATE "Inventory" SET "onHand" = -1 WHERE "id" = 'inv_1'`),
      /Inventory_onHand_nonneg_chk/i,
    );

    // Two simultaneous attempts to reserve the last unit (quantity = 1)
    await db.query(
      `INSERT INTO "user" ("id", "name", "email", "updatedAt") VALUES ('usr_2', 'Vikram', 'vikram@example.com', NOW())`,
    );

    const attempt1 = await db.query(
      `UPDATE "Inventory"
       SET "reserved" = "reserved" + $1, "version" = "version" + 1, "updatedAt" = NOW()
       WHERE "variantId" = $2 AND ("onHand" - "reserved") >= $1
       RETURNING "variantId", "reserved", "version"`,
      [1, "var_1"],
    );
    const attempt2 = await db.query(
      `UPDATE "Inventory"
       SET "reserved" = "reserved" + $1, "version" = "version" + 1, "updatedAt" = NOW()
       WHERE "variantId" = $2 AND ("onHand" - "reserved") >= $1
       RETURNING "variantId", "reserved", "version"`,
      [1, "var_1"],
    );

    assert.equal(attempt1.rows.length, 1);
    assert.equal(attempt2.rows.length, 0);
    assert.equal(attempt1.rows[0].reserved, 1);
    assert.equal(attempt1.rows[0].version, 1);
  });

  it("enforces Cart cascade delete, Order idempotency, snapshot isolation, and Restrict deletes", async () => {
    await db.query(
      `INSERT INTO "Cart" ("id", "userId", "updatedAt") VALUES ('cart_1', 'usr_2', NOW())`,
    );
    await db.query(
      `INSERT INTO "CartItem" ("id", "cartId", "variantId", "quantity", "updatedAt")
       VALUES ('ci_1', 'cart_1', 'var_1', 1, NOW())`,
    );

    // Rejects non-positive cart item quantity
    await assert.rejects(
      () => db.query(`UPDATE "CartItem" SET "quantity" = 0 WHERE "id" = 'ci_1'`),
      /CartItem_quantity_pos_chk/i,
    );

    // Cascade deletes CartItems when Cart is deleted
    await db.query(`DELETE FROM "Cart" WHERE "id" = 'cart_1'`);
    const remainingItems = await db.query(`SELECT * FROM "CartItem" WHERE "id" = 'ci_1'`);
    assert.equal(remainingItems.rows.length, 0);

    // Multiple orders with NULL idempotencyKey allowed for same user
    const addressSnapshot = JSON.stringify({
      recipientName: "Asha Rao",
      phone: "9876543210",
      addressLine1: "99 Koramangala",
      city: "Bengaluru",
      state: "KA",
      pincode: "560034",
      countryCode: "IN",
    });

    await db.query(
      `INSERT INTO "Order" ("id", "orderNumber", "userId", "subtotalPaise", "totalPaise", "deliveryAddressSnapshot", "idempotencyKey", "updatedAt")
       VALUES ('ord_1', 'GT-2026-0001', 'usr_1', 149900, 149900, $1::jsonb, NULL, NOW()),
              ('ord_2', 'GT-2026-0002', 'usr_1', 149900, 149900, $1::jsonb, NULL, NOW()),
              ('ord_3', 'GT-2026-0003', 'usr_1', 149900, 149900, $1::jsonb, 'idem-abc', NOW())`,
      [addressSnapshot],
    );

    // Rejects duplicate non-null (userId, idempotencyKey)
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "Order" ("id", "orderNumber", "userId", "subtotalPaise", "totalPaise", "deliveryAddressSnapshot", "idempotencyKey", "updatedAt")
           VALUES ('ord_dup', 'GT-2026-0004', 'usr_1', 149900, 149900, $1::jsonb, 'idem-abc', NOW())`,
          [addressSnapshot],
        ),
      /unique|duplicate key/i,
    );

    // OrderItem snapshot + InventoryReservation
    await db.query(
      `INSERT INTO "OrderItem" ("id", "orderId", "variantId", "productNameSnapshot", "variantNameSnapshot", "skuSnapshot", "unitPricePaise", "quantity", "taxPaise", "lineTotalPaise")
       VALUES ('oi_1', 'ord_3', 'var_1', 'Solar Circuit Explorer Kit', 'Standard', 'GT-SOLAR-01', 149900, 1, 0, 149900)`,
    );

    await db.query(
      `INSERT INTO "InventoryReservation" ("id", "orderId", "variantId", "quantity", "expiresAt")
       VALUES ('res_1', 'ord_3', 'var_1', 1, NOW() + INTERVAL '15 minutes')`,
    );

    // Rejects duplicate reservation line for same (orderId, variantId)
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "InventoryReservation" ("id", "orderId", "variantId", "quantity", "expiresAt")
           VALUES ('res_dup', 'ord_3', 'var_1', 1, NOW() + INTERVAL '15 minutes')`,
        ),
      /unique|duplicate key/i,
    );

    // Changing catalog product/variant/address does NOT mutate order snapshots
    await db.query(`UPDATE "Product" SET "name" = 'Renamed Solar Kit' WHERE "id" = 'prod_1'`);
    await db.query(`UPDATE "ProductVariant" SET "sellingPricePaise" = 179900 WHERE "id" = 'var_1'`);
    await db.query(`UPDATE "Address" SET "city" = 'Mumbai' WHERE "id" = 'addr_def_1'`);

    const snap = await db.query(
      `SELECT oi."productNameSnapshot", oi."unitPricePaise", o."deliveryAddressSnapshot"->>'city' AS city
       FROM "OrderItem" oi JOIN "Order" o ON o."id" = oi."orderId"
       WHERE oi."id" = 'oi_1'`,
    );
    assert.equal(snap.rows[0].productNameSnapshot, "Solar Circuit Explorer Kit");
    assert.equal(snap.rows[0].unitPricePaise, 149900);
    assert.equal(snap.rows[0].city, "Bengaluru");

    // Restrict delete prevents deleting referenced ProductVariant or User with Orders
    await assert.rejects(
      () => db.query(`DELETE FROM "ProductVariant" WHERE "id" = 'var_1'`),
      /foreign key/i,
    );
    await assert.rejects(
      () => db.query(`DELETE FROM "user" WHERE "id" = 'usr_1'`),
      /foreign key/i,
    );
  });

  it("enforces payment, webhook, shipping, pickup and operations constraints", async () => {
    // PaymentAttempt allows multiple NULL providerOrderId rows per provider, rejects duplicate non-null
    await db.query(
      `INSERT INTO "PaymentAttempt" ("id", "orderId", "provider", "providerOrderId", "providerPaymentId", "amountPaise", "updatedAt")
       VALUES ('pa_1', 'ord_3', 'RAZORPAY', NULL, NULL, 149900, NOW()),
              ('pa_2', 'ord_3', 'RAZORPAY', 'order_rzp_1', 'pay_rzp_1', 149900, NOW())`,
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "PaymentAttempt" ("id", "orderId", "provider", "providerOrderId", "amountPaise", "updatedAt")
           VALUES ('pa_dup', 'ord_3', 'RAZORPAY', 'order_rzp_1', 149900, NOW())`,
        ),
      /unique|duplicate key/i,
    );

    // WebhookEvent deduplication
    await db.query(
      `INSERT INTO "WebhookEvent" ("id", "provider", "providerEventId", "eventType", "signatureValid")
       VALUES ('we_1', 'RAZORPAY', 'evt_1', 'payment.captured', true)`,
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "WebhookEvent" ("id", "provider", "providerEventId", "eventType", "signatureValid")
           VALUES ('we_2', 'RAZORPAY', 'evt_1', 'payment.captured', true)`,
        ),
      /unique|duplicate key/i,
    );

    // Shipment, ShipmentEvent, PickupRequest, PickupRequestShipment, ShippingWebhookEvent
    await db.query(
      `INSERT INTO "Shipment" ("id", "orderId", "provider", "providerReference", "awbNumber", "pickupLocationName", "updatedAt")
       VALUES ('shp_1', 'ord_3', 'DELHIVERY', 'GT-2026-0003-1', NULL, 'BLR-HUB-01', NOW()),
              ('shp_2', 'ord_3', 'DELHIVERY', 'GT-2026-0003-2', 'AWB123456', 'BLR-HUB-01', NOW())`,
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "Shipment" ("id", "orderId", "provider", "providerReference", "awbNumber", "pickupLocationName", "updatedAt")
           VALUES ('shp_dup', 'ord_3', 'DELHIVERY', 'GT-2026-0003-3', 'AWB123456', 'BLR-HUB-01', NOW())`,
        ),
      /unique|duplicate key/i,
    );

    await db.query(
      `INSERT INTO "ShipmentEvent" ("id", "shipmentId", "dedupeKey", "normalizedStatus", "eventTime")
       VALUES ('se_1', 'shp_2', 'AWB123456|2026-12-03T10:00:00Z|UD|In Transit', 'IN_TRANSIT', NOW())`,
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "ShipmentEvent" ("id", "shipmentId", "dedupeKey", "normalizedStatus", "eventTime")
           VALUES ('se_2', 'shp_2', 'AWB123456|2026-12-03T10:00:00Z|UD|In Transit', 'IN_TRANSIT', NOW())`,
        ),
      /unique|duplicate key/i,
    );

    await db.query(
      `INSERT INTO "PickupRequest" ("id", "providerPickupId", "pickupLocationName", "scheduledDate", "createdByUserId", "updatedAt")
       VALUES ('pr_1', 'PUR-001', 'BLR-HUB-01', NOW(), 'usr_2', NOW())`,
    );
    await db.query(
      `INSERT INTO "PickupRequestShipment" ("pickupRequestId", "shipmentId") VALUES ('pr_1', 'shp_2')`,
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "PickupRequestShipment" ("pickupRequestId", "shipmentId") VALUES ('pr_1', 'shp_2')`,
        ),
      /primary key|unique|duplicate key/i,
    );

    await db.query(
      `INSERT INTO "ShippingWebhookEvent" ("id", "dedupeKey", "shipmentId", "authValid")
       VALUES ('swe_1', 'scan-dedupe-1', 'shp_2', true)`,
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "ShippingWebhookEvent" ("id", "dedupeKey", "shipmentId", "authValid")
           VALUES ('swe_2', 'scan-dedupe-1', 'shp_2', true)`,
        ),
      /unique|duplicate key/i,
    );

    // OutboxEvent unique idempotencyKey and AuditLog SetNull on user delete (user with no orders)
    await db.query(
      `INSERT INTO "OutboxEvent" ("id", "aggregateType", "aggregateId", "eventType", "payload", "idempotencyKey")
       VALUES ('out_1', 'ORDER', 'ord_3', 'order.confirmed', '{"orderId":"ord_3"}'::jsonb, 'outbox-ord_3-confirmed')`,
    );
    await assert.rejects(
      () =>
        db.query(
          `INSERT INTO "OutboxEvent" ("id", "aggregateType", "aggregateId", "eventType", "payload", "idempotencyKey")
           VALUES ('out_2', 'ORDER', 'ord_3', 'order.confirmed', '{"orderId":"ord_3"}'::jsonb, 'outbox-ord_3-confirmed')`,
        ),
      /unique|duplicate key/i,
    );

    await db.query(
      `INSERT INTO "AuditLog" ("id", "actorId", "action", "targetType", "targetId")
       VALUES ('aud_1', 'usr_2', 'PICKUP_REQUESTED', 'PICKUP_REQUEST', 'pr_1')`,
    );
    await db.query(`DELETE FROM "user" WHERE "id" = 'usr_2'`);
    const auditRow = await db.query(`SELECT "actorId" FROM "AuditLog" WHERE "id" = 'aud_1'`);
    assert.equal(auditRow.rows[0].actorId, null);
  });
  it("enforces the newer constraints: gift option stock, order gift totals and Amazon ASIN format", async () => {
    // Gift options (023): the starting list is seeded, stock can never go below what is held, prices are not negative.
    const seeded = await db.query(`SELECT count(*)::int AS n FROM "GiftOption"`);
    assert.equal(seeded.rows[0].n, 23);
    await assert.rejects(
      () => db.query(`INSERT INTO "GiftOption" ("id","groupKey","label","onHand","reserved","updatedAt") VALUES ('t-held','box','Held too many',1,2,NOW())`),
      /check|violates/i,
    );
    await assert.rejects(
      () => db.query(`INSERT INTO "GiftOption" ("id","groupKey","label","pricePaise","updatedAt") VALUES ('t-neg','box','Negative price',-1,NOW())`),
      /check|violates/i,
    );
    await db.query(`INSERT INTO "GiftOption" ("id","groupKey","label","onHand","reserved","updatedAt") VALUES ('t-ok','box','Fine',5,5,NOW())`);

    // OrderGiftItem needs a real order and gift option, and a positive quantity.
    await assert.rejects(
      () => db.query(`INSERT INTO "OrderGiftItem" ("id","orderId","giftOptionId","quantity","expiresAt") VALUES ('og_bad','no-such-order','t-ok',1,NOW())`),
      /foreign key|violates/i,
    );

    // Amazon ASIN (024): ten capital letters or digits, or nothing.
    const product = await db.query(`SELECT "id" FROM "Product" LIMIT 1`);
    assert.ok(product.rows.length > 0, "an earlier test created a product");
    const id = product.rows[0].id;
    for (const bad of ["b0csp3flhn", "B0CSP3FLH", "B0CSP3FLHNX", "B0CSP3-LHN"]) {
      await assert.rejects(() => db.query(`UPDATE "Product" SET "amazonAsin" = $1 WHERE "id" = $2`, [bad, id]), /check|violates/i, bad);
    }
    await db.query(`UPDATE "Product" SET "amazonAsin" = 'B0CSP3FLHN' WHERE "id" = $1`, [id]);
    await db.query(`UPDATE "Product" SET "amazonAsin" = NULL WHERE "id" = $1`, [id]);
  });
});
