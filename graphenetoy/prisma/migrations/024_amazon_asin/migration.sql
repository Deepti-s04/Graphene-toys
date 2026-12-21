-- Amazon listing id per product (ADR-052): "Buy on Amazon" links straight to the listing.
ALTER TABLE "Product" ADD COLUMN "amazonAsin" TEXT;
ALTER TABLE "Product" ADD CONSTRAINT "Product_amazonAsin_format_check" CHECK ("amazonAsin" IS NULL OR "amazonAsin" ~ '^[A-Z0-9]{10}$');
CREATE INDEX "Product_amazonAsin_idx" ON "Product"("amazonAsin");
