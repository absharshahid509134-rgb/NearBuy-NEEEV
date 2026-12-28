import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getCatalogue, variantIndex, isDbConfigured } from '@/lib/catalogue';
import { CART_COOKIE, COUPON_COOKIE, parseCartCookie, priceCart, sanitizeCouponCode, type CouponLike } from '@/lib/cart';
import { generateOrderCode } from '@/lib/auth';
import { lookupCoupon } from '@/lib/coupons';
import { validateCheckout, firstCheckoutError, type CheckoutFormValues, type PaymentMethod } from '@/lib/validation';
import { codAvailableFor, codMasterEnabled, fulfilmentConfigured, getStoreConfig, razorpayConfigured } from '@/lib/store-config';
import { ensureRazorpayCheckoutForOrder, ProviderNotConfiguredError } from '@/lib/razorpay-checkout';

/**
 * Create an order (Phase 6). Hardening rules:
 *  - The client sends ONLY contact/delivery/payment-method/coupon. Prices,
 *    shipping, GST and totals are recomputed here from the live catalogue
 *    and store config — client-submitted totals are never read.
 *  - Availability, inventory caps, coupon validity (incl. usage limits)
 *    and COD availability are all validated server-side.
 *  - Idempotency-Key makes retries/double-clicks safe: a replay returns the
 *    original order instead of creating a duplicate.
 *  - Fails closed (503, NO order created) until the database AND a usable
 *    payment method exist. Nothing is charged here; Razorpay collection
 *    happens via the hosted modal + signature/webhook verification, and
 *    COD orders are only accepted when COD is enabled AND fulfilment is
 *    configured to support them.
 *  - No request bodies, addresses, phone numbers or secrets are logged.
 */

class CouponExhaustedError extends Error {}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request. Please try again.' }, { status: 400 });

  const store = await cookies();
  const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');

  const paymentMethodRaw = str('paymentMethod').toUpperCase();
  const paymentMethod: PaymentMethod = paymentMethodRaw === 'COD' ? 'COD' : 'RAZORPAY';

  const raw: CheckoutFormValues = {
    name: str('name'),
    email: str('email'),
    phone: str('phone'),
    houseFlat: str('houseFlat') || str('addressLine1'),
    streetArea: str('streetArea') || str('addressLine2'),
    landmark: str('landmark'),
    city: str('city'),
    state: str('state'),
    pincode: str('pincode'),
    country: str('country') || 'India',
    paymentMethod,
    // An explicitly submitted coupon field wins (including blank = none);
    // the cookie is only a fallback for older clients.
    couponCode: 'couponCode' in body ? sanitizeCouponCode(str('couponCode')) : sanitizeCouponCode(store.get(COUPON_COOKIE)?.value),
  };
  const { values, errors } = validateCheckout(raw);
  const firstError = firstCheckoutError(errors);
  if (firstError) {
    return NextResponse.json({ error: firstError, fieldErrors: errors }, { status: 422 });
  }

  const { products, source } = await getCatalogue();
  if (source !== 'db' || !isDbConfigured()) {
    return NextResponse.json(
      { error: 'Checkout is not live yet: the live catalogue database is not configured. No order was created and nothing was charged.' },
      { status: 503 },
    );
  }

  const { prisma } = await import('@/lib/prisma');

  // Idempotent replay: return the original order, never a duplicate.
  const idempotencyKey = req.headers.get('idempotency-key')?.slice(0, 128) || undefined;
  if (idempotencyKey) {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey } });
    if (existing) {
      return NextResponse.json({ code: existing.code, email: existing.email, paymentMethod: existing.paymentMethod, duplicate: true });
    }
  }

  const cartLines = parseCartCookie(store.get(CART_COOKIE)?.value);
  if (cartLines.length === 0) return NextResponse.json({ error: 'Your bag is empty.' }, { status: 422 });

  const config = getStoreConfig();

  // Coupon: looked up server-side; unknown/invalid codes are never applied.
  let coupon: CouponLike | null = null;
  if (values.couponCode) {
    const lookup = await lookupCoupon(values.couponCode);
    if (!lookup.found) return NextResponse.json({ error: `Coupon "${values.couponCode}" was not recognised.` }, { status: 422 });
    coupon = lookup.coupon;
  }

  const priced = priceCart(cartLines, variantIndex(products), coupon, new Date(), {
    config,
    paymentMethod,
  });
  if (priced.lines.length === 0) {
    return NextResponse.json({ error: 'The items in your bag are no longer available.' }, { status: 422 });
  }
  if (coupon && priced.couponError) return NextResponse.json({ error: priced.couponError }, { status: 422 });
  if (priced.totalPaise <= 0) return NextResponse.json({ error: 'This order total is invalid. Please review your bag.' }, { status: 422 });

  // Payment gates — evaluated before any order exists.
  if (paymentMethod === 'RAZORPAY' && !razorpayConfigured()) {
    return NextResponse.json(
      { error: 'Online payment opens at launch: Razorpay is not configured yet. No order was created and nothing was charged.' },
      { status: 503 },
    );
  }
  if (paymentMethod === 'COD') {
    const available = codAvailableFor(config, {
      pincode: values.pincode,
      totalPaise: priced.totalPaise,
      fulfilmentReady: fulfilmentConfigured(),
    });
    if (!available) {
      return NextResponse.json(
        {
          error: codMasterEnabled(config)
            ? 'Cash on Delivery is not available for this PIN code or order value.'
            : 'Cash on Delivery is not available right now. Please pay online instead.',
        },
        { status: 422 },
      );
    }
  }

  const discountApplied = priced.discountPaise > 0;

  let created: { id: string; code: string; email: string };
  try {
    created = await prisma.$transaction(async (tx) => {
      // Re-check coupon usage inside the transaction so parallel retries
      // cannot overspend a capped coupon.
      if (coupon && discountApplied) {
        const fresh = await tx.coupon.findUnique({ where: { code: coupon.code } });
        if (fresh && fresh.maxUses != null && fresh.usedCount >= fresh.maxUses) {
          throw new CouponExhaustedError('This coupon has reached its limit.');
        }
        if (fresh) await tx.coupon.update({ where: { code: coupon.code }, data: { usedCount: { increment: 1 } } });
      }

      return tx.order.create({
        data: {
          code: generateOrderCode(),
          idempotencyKey,
          email: values.email,
          phone: values.phone,
          name: values.name,
          addressLine1: `${values.houseFlat}, ${values.streetArea}`,
          addressLine2: null,
          houseFlat: values.houseFlat,
          streetArea: values.streetArea,
          landmark: values.landmark || null,
          city: values.city,
          state: values.state,
          pincode: values.pincode,
          country: values.country,
          subtotalPaise: priced.subtotalPaise,
          discountPaise: priced.discountPaise,
          shippingPaise: priced.shippingPaise,
          taxPaise: priced.taxPaise,
          codFeePaise: priced.codFeePaise,
          totalPaise: priced.totalPaise,
          couponCode: discountApplied ? coupon?.code ?? null : null,
          paymentMethod,
          status: 'PENDING_PAYMENT',
          paymentStatus: 'PENDING_PROVIDER',
          items: {
            create: priced.lines.map((l) => ({
              variantId: l.variantId,
              productName: l.productName ?? l.label,
              variantLabel: l.label,
              supplierSku: l.supplierSku,
              unitPricePaise: l.unitPricePaise,
              qty: l.qty,
            })),
          },
          payment: {
            create: {
              provider: paymentMethod === 'COD' ? 'cod' : 'razorpay',
              amountPaise: priced.totalPaise,
              status: 'PENDING_PROVIDER',
            },
          },
          podFulfilment: { create: { provider: 'qikink', status: 'NOT_SUBMITTED' } },
        },
        select: { id: true, code: true, email: true },
      });
    });
  } catch (err) {
    if (err instanceof CouponExhaustedError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    // Unique idempotencyKey race: a parallel retry already created the order.
    if (typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002' && idempotencyKey) {
      const existing = await prisma.order.findUnique({ where: { idempotencyKey } });
      if (existing) {
        return NextResponse.json({ code: existing.code, email: existing.email, paymentMethod: existing.paymentMethod, duplicate: true });
      }
    }
    throw err;
  }

  // COD: the order is placed; collection happens at the door. No provider
  // call is made and the POD fulfilment stays NOT_SUBMITTED until ops confirm.
  if (paymentMethod === 'COD') {
    return NextResponse.json(
      { code: created.code, email: created.email, paymentMethod, paymentPending: false },
      { status: 201 },
    );
  }

  // Online: ask Razorpay for a payment order against the STORED total.
  // If that call fails, the order stands as reserved/unpaid and the customer
  // can retry payment from the order page — no duplicate order is created.
  try {
    const payment = await ensureRazorpayCheckoutForOrder({
      id: created.id,
      code: created.code,
      totalPaise: priced.totalPaise,
      payment: { providerOrderId: null },
    });
    return NextResponse.json(
      { code: created.code, email: created.email, paymentMethod, paymentPending: false, payment },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof ProviderNotConfiguredError) {
      return NextResponse.json(
        { code: created.code, email: created.email, paymentMethod, paymentPending: true },
        { status: 201 },
      );
    }
    return NextResponse.json(
      { code: created.code, email: created.email, paymentMethod, paymentPending: true },
      { status: 201 },
    );
  }
}
