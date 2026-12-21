-- Shipment tracking: what Delhivery tells us about a parcel (ADR-050), and WhatsApp updates.
ALTER TYPE "NotificationChannel" ADD VALUE IF NOT EXISTS 'WHATSAPP';

ALTER TABLE "Shipment" ADD COLUMN "expectedDeliveryAt" TIMESTAMP(3);
ALTER TABLE "Shipment" ADD COLUMN "lastLocation" TEXT;
ALTER TABLE "Shipment" ADD COLUMN "lastEventAt" TIMESTAMP(3);
