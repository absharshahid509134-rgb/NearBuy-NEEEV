import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getCatalogue, variantIndex, isDbConfigured } from '@/lib/catalogue';
import { parseCartCookie, priceCart, sanitizeCouponCode } from '@/lib/cart';
import { lookupCoupon } from '@/lib/coupons';
import { getStoreConfig } from '@/lib/store-config';

/**
 * Validate (but do not consume) a coupon against the current cookie cart.
 * The server reprices everything; the client sends only the code.
 * A successful validation does NOT reserve the coupon — usage is counted
 * transactionally at order creation, so concurrent checkouts cannot
 * overspend a capped coupon.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const code = sanitizeCouponCode(typeof body.code === 'string' ? body.code : '');
  if (!code) return NextResponse.json({ error: 'Enter a coupon code.' }, { status: 422 });

  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Coupons open at launch — the live database is not configured yet.' },
      { status: 503 },
    );
  }

  const store = await cookies();
  const cartLines = parseCartCookie(store.get('sf_cart')?.value);
  if (cartLines.length === 0) return NextResponse.json({ error: 'Your bag is empty — add something first.' }, { status: 422 });

  const lookup = await lookupCoupon(code);
  if (!lookup.found) {
    return NextResponse.json({ error: `Coupon "${code}" was not recognised.` }, { status: 422 });
  }

  const { products } = await getCatalogue();
  const priced = priceCart(cartLines, variantIndex(products), lookup.coupon, new Date(), {
    config: getStoreConfig(),
  });
  if (priced.lines.length === 0) {
    return NextResponse.json({ error: 'The items in your bag are no longer available.' }, { status: 422 });
  }
  if (priced.couponError) {
    return NextResponse.json({ error: priced.couponError }, { status: 422 });
  }

  return NextResponse.json({
    code: lookup.coupon.code,
    discountPaise: priced.discountPaise,
    subtotalPaise: priced.subtotalPaise,
    shippingPaise: priced.shippingPaise,
    taxPaise: priced.taxPaise,
    totalPaise: priced.totalPaise,
  });
}
