CREATE TABLE "PriceHistory" (
 "id" TEXT NOT NULL,
 "productId" TEXT NOT NULL,
 "price" DECIMAL(12,2) NOT NULL,
 "mrp" DECIMAL(12,2),
 "currency" TEXT NOT NULL DEFAULT 'INR',
 "inStock" BOOLEAN NOT NULL,
 "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "PriceHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PriceHistory_productId_recordedAt_idx" ON "PriceHistory"("productId", "recordedAt");
ALTER TABLE "PriceHistory" ADD CONSTRAINT "PriceHistory_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
