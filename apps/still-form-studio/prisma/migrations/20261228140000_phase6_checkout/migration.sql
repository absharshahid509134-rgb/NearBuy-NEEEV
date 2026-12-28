-- Phase 6: professional cart & checkout.
-- Hand-written in the sandbox (Prisma engine download is blocked there);
-- verify with `prisma migrate diff` on a networked machine before deploying.
--
-- Order: split delivery address (house/flat, street/area, landmark, country),
-- COD fee snapshot and payment method. Existing rows keep their addressLine1
-- and take the safe defaults (country India, RAZORPAY, codFee 0).
ALTER TABLE "Order" ADD COLUMN "houseFlat" TEXT;
ALTER TABLE "Order" ADD COLUMN "streetArea" TEXT;
ALTER TABLE "Order" ADD COLUMN "landmark" TEXT;
ALTER TABLE "Order" ADD COLUMN "country" TEXT NOT NULL DEFAULT 'India';
ALTER TABLE "Order" ADD COLUMN "codFeePaise" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "paymentMethod" TEXT NOT NULL DEFAULT 'RAZORPAY';

-- Saved addresses gain the same Indian-format fields.
ALTER TABLE "Address" ADD COLUMN "landmark" TEXT;
ALTER TABLE "Address" ADD COLUMN "country" TEXT NOT NULL DEFAULT 'India';

-- Coupon usage limits: counted at order creation inside the checkout
-- transaction so a capped coupon cannot be overspent by parallel retries.
ALTER TABLE "Coupon" ADD COLUMN "maxUses" INTEGER;
ALTER TABLE "Coupon" ADD COLUMN "usedCount" INTEGER NOT NULL DEFAULT 0;
