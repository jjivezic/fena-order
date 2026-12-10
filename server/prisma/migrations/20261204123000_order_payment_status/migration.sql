-- Split the single order status into an order lifecycle status and a payment status.

-- 1. Order lifecycle: PAID -> COMPLETED (RENAME VALUE keeps existing rows intact).
ALTER TYPE "OrderStatus" RENAME VALUE 'PAID' TO 'COMPLETED';

-- 2. Order-level payment state.
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'FAILED', 'PAID', 'EXPIRED', 'REFUNDED');

-- 3. Payment attempts can be charges or refunds.
CREATE TYPE "PaymentAttemptType" AS ENUM ('CHARGE', 'REFUND');

ALTER TABLE "payment_attempts" ADD COLUMN "type" "PaymentAttemptType" NOT NULL DEFAULT 'CHARGE';

-- 4. Add paymentStatus and backfill it from the previous combined status.
ALTER TABLE "orders" ADD COLUMN "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID';

UPDATE "orders"
SET "paymentStatus" = CASE "status"::text
  WHEN 'COMPLETED' THEN 'PAID'::"PaymentStatus"
  WHEN 'EXPIRED'   THEN 'EXPIRED'::"PaymentStatus"
  WHEN 'REFUNDED'  THEN 'REFUNDED'::"PaymentStatus"
  ELSE 'UNPAID'::"PaymentStatus"
END;

CREATE INDEX "orders_status_paymentStatus_idx" ON "orders"("status", "paymentStatus");

-- 5. Order items must reference an existing product.
--    The price/name/category columns remain as an immutable snapshot of the sale.
ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "products"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "order_items_productId_idx" ON "order_items"("productId");
