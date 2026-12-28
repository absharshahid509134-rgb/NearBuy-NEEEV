/**
 * Server-side coupon lookup (Phase 6). Coupons live in the database; the
 * client only ever sends a code. Unknown codes are reported honestly and
 * never applied. Fails closed (returns null) when no database is configured.
 * Never logs coupon codes with customer data or any secret.
 */
import type { CouponLike } from './cart';
import { isDbConfigured } from './catalogue';

export type CouponLookup =
  | { found: true; coupon: CouponLike }
  | { found: false; reason: 'unconfigured' | 'not_found' };

export async function lookupCoupon(code: string): Promise<CouponLookup> {
  if (!isDbConfigured()) return { found: false, reason: 'unconfigured' };
  const { prisma } = await import('./prisma');
  const row = await prisma.coupon.findUnique({ where: { code } });
  if (!row) return { found: false, reason: 'not_found' };
  if (row.kind !== 'PERCENT' && row.kind !== 'FLAT') {
    // Misconfigured row: treat as unusable rather than guessing its meaning.
    return { found: false, reason: 'not_found' };
  }
  return {
    found: true,
    coupon: {
      code: row.code,
      kind: row.kind,
      value: row.value,
      minBasketPaise: row.minBasketPaise,
      maxDiscountPaise: row.maxDiscountPaise,
      maxUses: row.maxUses,
      usedCount: row.usedCount,
      expiresAt: row.expiresAt,
      isActive: row.isActive,
    },
  };
}
