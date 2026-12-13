-- Cash on Delivery with an online advance (ADR-036): the part paid up front.
ALTER TABLE "Order" ADD COLUMN "advancePaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD CONSTRAINT "Order_advancePaise_check" CHECK ("advancePaise" >= 0 AND "advancePaise" <= "totalPaise");
