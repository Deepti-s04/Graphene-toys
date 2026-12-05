-- Checkout: cash on delivery, payment method per attempt, richer delivery addresses (ADR-016).

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('ONLINE', 'COD');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'ONLINE',
ADD COLUMN "codFeePaise" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Order" ADD CONSTRAINT "Order_codFeePaise_nonnegative" CHECK ("codFeePaise" >= 0);

-- AlterTable
ALTER TABLE "PaymentAttempt" ADD COLUMN "method" TEXT;

-- AlterTable
ALTER TABLE "Address" ADD COLUMN "deliveryInstructions" TEXT,
ADD COLUMN "latitude" DOUBLE PRECISION,
ADD COLUMN "longitude" DOUBLE PRECISION;
