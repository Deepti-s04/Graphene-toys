-- Gift packing at checkout (ADR-038).

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "giftPackPaise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "giftPackSnapshot" JSONB;

-- Keep money non-negative, like the other Order amounts.
ALTER TABLE "Order" ADD CONSTRAINT "Order_giftPackPaise_nonnegative" CHECK ("giftPackPaise" >= 0);
