-- CreateEnum
CREATE TYPE "CommissionStatus" AS ENUM ('pending', 'validated', 'payable', 'invoice_raised', 'paid', 'rejected', 'reversed');

-- Backfill legacy anonymous clicks without inventing user attribution.
UPDATE "ClickEvent" SET "sessionId" = 'legacy:' || "id" WHERE "sessionId" IS NULL;
-- AlterTable
ALTER TABLE "ClickEvent" ADD COLUMN     "campaignId" TEXT,
ADD COLUMN     "clickId" TEXT,
ADD COLUMN     "subId" TEXT,
ALTER COLUMN "sessionId" SET NOT NULL;

UPDATE "ClickEvent" SET "clickId" = md5('legacy-click:' || "id");
ALTER TABLE "ClickEvent" ALTER COLUMN "clickId" SET NOT NULL;
-- CreateTable
CREATE TABLE "MerchantTransaction" (
    "id" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "clickId" TEXT,
    "subId" TEXT,
    "saleAmount" DECIMAL(12,2) NOT NULL,
    "commission" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "status" "CommissionStatus" NOT NULL,
    "eventTimestamp" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MerchantTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Commission" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "status" "CommissionStatus" NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Commission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostbackEvent" (
    "id" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "processed" BOOLEAN NOT NULL DEFAULT false,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PostbackEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MerchantTransaction_clickId_idx" ON "MerchantTransaction"("clickId");

-- CreateIndex
CREATE UNIQUE INDEX "MerchantTransaction_network_externalId_key" ON "MerchantTransaction"("network", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Commission_transactionId_key" ON "Commission"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "PostbackEvent_idempotencyKey_key" ON "PostbackEvent"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "ClickEvent_clickId_key" ON "ClickEvent"("clickId");

-- AddForeignKey
ALTER TABLE "Commission" ADD CONSTRAINT "Commission_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "MerchantTransaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
