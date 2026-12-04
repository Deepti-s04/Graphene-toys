-- CreateEnum
CREATE TYPE "ShipmentProvider" AS ENUM ('DELHIVERY');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('CREATED', 'MANIFESTED', 'PICKUP_SCHEDULED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_ATTEMPTED', 'EXCEPTION', 'NDR', 'RTO_INITIATED', 'RTO_IN_TRANSIT', 'RTO_DELIVERED', 'CANCELLED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "PickupRequestStatus" AS ENUM ('REQUESTED', 'SCHEDULED', 'PICKED_UP', 'COMPLETED', 'FAILED', 'CANCELLED', 'UNKNOWN');

-- CreateTable
CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "provider" "ShipmentProvider" NOT NULL DEFAULT 'DELHIVERY',
    "providerShipmentId" TEXT,
    "providerReference" TEXT NOT NULL,
    "awbNumber" TEXT,
    "pickupLocationName" TEXT NOT NULL,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'CREATED',
    "courierName" TEXT,
    "labelUrl" TEXT,
    "labelStorageKey" TEXT,
    "manifestedAt" TIMESTAMP(3),
    "pickedUpAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "lastTrackedAt" TIMESTAMP(3),
    "lastProviderStatus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShipmentEvent" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "providerEventId" TEXT,
    "dedupeKey" TEXT NOT NULL,
    "nslCode" TEXT,
    "scanType" TEXT,
    "rawStatus" TEXT,
    "normalizedStatus" "ShipmentStatus" NOT NULL,
    "location" TEXT,
    "instructions" TEXT,
    "eventTime" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShipmentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PickupRequest" (
    "id" TEXT NOT NULL,
    "providerPickupId" TEXT,
    "pickupLocationName" TEXT NOT NULL,
    "scheduledDate" TIMESTAMP(3) NOT NULL,
    "status" "PickupRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "providerResponseReference" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PickupRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PickupRequestShipment" (
    "pickupRequestId" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PickupRequestShipment_pkey" PRIMARY KEY ("pickupRequestId","shipmentId")
);

-- CreateTable
CREATE TABLE "ShippingWebhookEvent" (
    "id" TEXT NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "shipmentId" TEXT,
    "authValid" BOOLEAN NOT NULL,
    "processingStatus" "WebhookProcessingStatus" NOT NULL DEFAULT 'RECEIVED',
    "providerAwb" TEXT,
    "providerReference" TEXT,
    "payloadReference" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "lastErrorCode" TEXT,

    CONSTRAINT "ShippingWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Shipment_orderId_createdAt_idx" ON "Shipment"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "Shipment_provider_status_lastTrackedAt_idx" ON "Shipment"("provider", "status", "lastTrackedAt");

-- CreateIndex
CREATE INDEX "Shipment_providerReference_idx" ON "Shipment"("providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_provider_awbNumber_key" ON "Shipment"("provider", "awbNumber");

-- CreateIndex
CREATE INDEX "ShipmentEvent_shipmentId_eventTime_idx" ON "ShipmentEvent"("shipmentId", "eventTime");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentEvent_shipmentId_dedupeKey_key" ON "ShipmentEvent"("shipmentId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "PickupRequest_providerPickupId_key" ON "PickupRequest"("providerPickupId");

-- CreateIndex
CREATE INDEX "PickupRequest_pickupLocationName_scheduledDate_status_idx" ON "PickupRequest"("pickupLocationName", "scheduledDate", "status");

-- CreateIndex
CREATE INDEX "PickupRequest_createdByUserId_idx" ON "PickupRequest"("createdByUserId");

-- CreateIndex
CREATE INDEX "PickupRequestShipment_shipmentId_idx" ON "PickupRequestShipment"("shipmentId");

-- CreateIndex
CREATE UNIQUE INDEX "ShippingWebhookEvent_dedupeKey_key" ON "ShippingWebhookEvent"("dedupeKey");

-- CreateIndex
CREATE INDEX "ShippingWebhookEvent_processingStatus_receivedAt_idx" ON "ShippingWebhookEvent"("processingStatus", "receivedAt");

-- CreateIndex
CREATE INDEX "ShippingWebhookEvent_shipmentId_idx" ON "ShippingWebhookEvent"("shipmentId");

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupRequest" ADD CONSTRAINT "PickupRequest_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupRequestShipment" ADD CONSTRAINT "PickupRequestShipment_pickupRequestId_fkey" FOREIGN KEY ("pickupRequestId") REFERENCES "PickupRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupRequestShipment" ADD CONSTRAINT "PickupRequestShipment_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShippingWebhookEvent" ADD CONSTRAINT "ShippingWebhookEvent_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

