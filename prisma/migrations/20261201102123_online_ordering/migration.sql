-- AlterTable
ALTER TABLE "Restaurant" ADD COLUMN     "deliveryAreaNote" TEXT,
ADD COLUMN     "deliveryEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "deliveryEtaMinutes" INTEGER NOT NULL DEFAULT 45,
ADD COLUMN     "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 60,
ADD COLUMN     "deliveryMinOrder" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "freeDeliveryAbove" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "onlineOrdersPaused" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pickupEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pickupEtaMinutes" INTEGER NOT NULL DEFAULT 20;

-- CreateTable
CREATE TABLE "OnlineOrder" (
    "id" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "trackingToken" TEXT NOT NULL,
    "fulfillmentType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "deliveryAddress" TEXT,
    "deliveryNote" TEXT,
    "specialNote" TEXT,
    "subtotal" DOUBLE PRECISION NOT NULL,
    "vatAmount" DOUBLE PRECISION NOT NULL,
    "deliveryFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmount" DOUBLE PRECISION NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
    "paymentTrxId" TEXT,
    "paidAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "estimatedReadyAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnlineOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OnlineOrderItem" (
    "id" TEXT NOT NULL,
    "onlineOrderId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL,
    "spiceLevel" TEXT,
    "notes" TEXT,

    CONSTRAINT "OnlineOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OnlineOrder_trackingToken_key" ON "OnlineOrder"("trackingToken");

-- CreateIndex
CREATE INDEX "OnlineOrder_restaurantId_status_idx" ON "OnlineOrder"("restaurantId", "status");

-- CreateIndex
CREATE INDEX "OnlineOrder_restaurantId_createdAt_idx" ON "OnlineOrder"("restaurantId", "createdAt");

-- CreateIndex
CREATE INDEX "OnlineOrder_restaurantId_customerPhone_idx" ON "OnlineOrder"("restaurantId", "customerPhone");

-- CreateIndex
CREATE UNIQUE INDEX "OnlineOrder_restaurantId_orderNumber_key" ON "OnlineOrder"("restaurantId", "orderNumber");

-- AddForeignKey
ALTER TABLE "OnlineOrder" ADD CONSTRAINT "OnlineOrder_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OnlineOrderItem" ADD CONSTRAINT "OnlineOrderItem_onlineOrderId_fkey" FOREIGN KEY ("onlineOrderId") REFERENCES "OnlineOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
