-- Phase 9: advanced admin dashboard.
-- Hand-written in the sandbox (Prisma engine download is blocked there);
-- verify with `prisma migrate diff` on a networked machine before deploying.
--
-- Order ops: private internal notes, cancellation reasons/timestamps and
-- refund-request tracking (the REFUND_PENDING / REFUNDED statuses already
-- exist). All additive with safe defaults — existing rows are untouched.
ALTER TABLE "Order" ADD COLUMN "internalNotes" TEXT;
ALTER TABLE "Order" ADD COLUMN "cancellationReason" TEXT;
ALTER TABLE "Order" ADD COLUMN "cancelledAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN "refundRequested" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "refundRequestedAt" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN "refundReason" TEXT;

-- Customer account status shown in the admin directory.
ALTER TABLE "User" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
