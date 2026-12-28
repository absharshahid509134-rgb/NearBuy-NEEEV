-- Phase 4: real sales counter for best-selling sorting.
-- Defaults to 0; incremented only when a payment is confirmed (webhook),
-- never seeded or faked. Best-sellers UI hides itself while all counts are 0.
ALTER TABLE "Product" ADD COLUMN "salesCount" INTEGER NOT NULL DEFAULT 0;
