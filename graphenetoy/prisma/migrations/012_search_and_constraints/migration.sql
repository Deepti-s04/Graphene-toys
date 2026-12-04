-- 012_search_and_constraints (TSE-DB-001 §4, §7, §8, §10)
-- PostgreSQL-specific partial unique indexes, check constraints, and GIN full-text search indexes.

-- 1. Partial unique index: at most one default address per user while allowing
--    unlimited non-default addresses (TSE-DB-001 §4.1.3).
CREATE UNIQUE INDEX "Address_userId_default_unique_idx"
  ON "Address" ("userId")
  WHERE "isDefault" = true;

-- 2. Catalog constraints (TSE-DB-001 §4.2.1, §4.2.3, §4.2.4)
ALTER TABLE "Category"
  ADD CONSTRAINT "Category_no_self_parent_chk"
  CHECK ("parentId" IS NULL OR "parentId" <> "id");

ALTER TABLE "Product"
  ADD CONSTRAINT "Product_ageMin_nonneg_chk"
  CHECK ("ageMin" IS NULL OR "ageMin" >= 0);

ALTER TABLE "Product"
  ADD CONSTRAINT "Product_ageMax_nonneg_chk"
  CHECK ("ageMax" IS NULL OR "ageMax" >= 0);

ALTER TABLE "Product"
  ADD CONSTRAINT "Product_age_range_chk"
  CHECK ("ageMin" IS NULL OR "ageMax" IS NULL OR "ageMin" <= "ageMax");

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "ProductVariant_mrpPaise_nonneg_chk"
  CHECK ("mrpPaise" >= 0);

ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "ProductVariant_sellingPricePaise_nonneg_chk"
  CHECK ("sellingPricePaise" >= 0);

-- 3. Cart, order, payment and operations check constraints (TSE-DB-001 §4.4–§4.7, §7)
ALTER TABLE "CartItem"
  ADD CONSTRAINT "CartItem_quantity_pos_chk"
  CHECK ("quantity" > 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_subtotalPaise_nonneg_chk"
  CHECK ("subtotalPaise" >= 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_discountPaise_nonneg_chk"
  CHECK ("discountPaise" >= 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_shippingPaise_nonneg_chk"
  CHECK ("shippingPaise" >= 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_taxPaise_nonneg_chk"
  CHECK ("taxPaise" >= 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_totalPaise_nonneg_chk"
  CHECK ("totalPaise" >= 0);

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_quantity_pos_chk"
  CHECK ("quantity" > 0);

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_unitPricePaise_nonneg_chk"
  CHECK ("unitPricePaise" >= 0);

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_taxPaise_nonneg_chk"
  CHECK ("taxPaise" >= 0);

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "OrderItem_lineTotalPaise_nonneg_chk"
  CHECK ("lineTotalPaise" >= 0);

ALTER TABLE "PaymentAttempt"
  ADD CONSTRAINT "PaymentAttempt_amountPaise_nonneg_chk"
  CHECK ("amountPaise" >= 0);

ALTER TABLE "Refund"
  ADD CONSTRAINT "Refund_amountPaise_nonneg_chk"
  CHECK ("amountPaise" >= 0);

ALTER TABLE "Notification"
  ADD CONSTRAINT "Notification_attemptCount_nonneg_chk"
  CHECK ("attemptCount" >= 0);

ALTER TABLE "OutboxEvent"
  ADD CONSTRAINT "OutboxEvent_attemptCount_nonneg_chk"
  CHECK ("attemptCount" >= 0);

-- 4. PostgreSQL full-text search GIN indexes over product name, summary, description,
--    brand and category (TSE-DB-001 §4.2.3, §8).
CREATE INDEX "Product_search_gin_idx" ON "Product" USING GIN (
  (
    setweight(to_tsvector('english', coalesce("name", '')), 'A') ||
    setweight(to_tsvector('english', coalesce("shortDescription", '')), 'B') ||
    setweight(to_tsvector('english', coalesce("description", '')), 'C')
  )
);

CREATE INDEX "Brand_name_search_gin_idx" ON "Brand" USING GIN (
  (to_tsvector('english', coalesce("name", '')))
);

CREATE INDEX "Category_name_search_gin_idx" ON "Category" USING GIN (
  (to_tsvector('english', coalesce("name", '')))
);
