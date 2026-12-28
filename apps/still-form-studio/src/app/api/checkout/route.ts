import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getCatalogue, variantIndex, isDbConfigured } from '@/lib/catalogue';
import { parseCartCookie, priceCart } from '@/lib/cart';
import { generateOrderCode } from '@/lib/auth';

/**
 * Create an order. Server reprices everything from the catalogue; the client
 * only sends contact/address + coupon. Idempotency-Key makes retries safe.
 * Fails closed (503) until DATABASE_URL + live catalogue exist.
 * Payment stays PENDING_PROVIDER until Razorpay keys are configured — this
 * endpoint never simulates a successful payment.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });

  const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string).trim() : '');
  const name = str('name');
  const email = str('email').toLowerCase();
  const phone = str('phone');
  const addressLine1 = str('addressLine1');
  const addressLine2 = str('addressLine2') || null;
  const city = str('city');
  const state = str('state');
  const pincode = str('pincode');
  const couponCode = str('couponCode').toUpperCase() || null;

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'A valid name and email are required.' }, { status: 422 });
  if (!/^[6-9]\d{9}$/.test(phone.replace(/\s/g, ''))) return NextResponse.json({ error: 'Enter a valid 10-digit Indian mobile number.' }, { status: 422 });
  if (!addressLine1 || !city || !state) return NextResponse.json({ error: 'Full address (line 1, city, state) is required.' }, { status: 422 });
  if (!/^\d{6}$/.test(pincode)) return NextResponse.json({ error: 'Enter a valid 6-digit pincode.' }, { status: 422 });

  const { products, source } = await getCatalogue();
  if (source !== 'db' || !isDbConfigured()) {
    return NextResponse.json(
      { error: 'Checkout is not live yet: the live catalogue database is not configured. No order was created and nothing was charged.' },
      { status: 503 },
    );
  }

  const store = await cookies();
  const cartLines = parseCartCookie(store.get('sf_cart')?.value);
  if (cartLines.length === 0) return NextResponse.json({ error: 'Your bag is empty.' }, { status: 422 });

  // Coupon lookup (DB). Unknown/inactive coupons are reported, not applied.
  let coupon = null as null | {
    code: string; kind: 'PERCENT' | 'FLAT'; value: number; minBasketPaise: number;
    maxDiscountPaise: number | null; expiresAt: Date | null; isActive: boolean;
  };
  const { prisma } = await import('@/lib/prisma');
  if (couponCode) {
    const found = await prisma.coupon.findUnique({ where: { code: couponCode } });
    if (!found) return NextResponse.json({ error: `Coupon "${couponCode}" was not recognised.` }, { status: 422 });
    if (found.kind !== 'PERCENT' && found.kind !== 'FLAT') {
      return NextResponse.json({ error: `Coupon "${couponCode}" is misconfigured.` }, { status: 422 });
    }
    coupon = { ...found, kind: found.kind };
  }

  const priced = priceCart(cartLines, variantIndex(products), coupon);
  if (priced.lines.length === 0) return NextResponse.json({ error: 'The items in your bag are no longer available.' }, { status: 422 });
  if (coupon && priced.couponError) return NextResponse.json({ error: priced.couponError }, { status: 422 });

  const idempotencyKey = req.headers.get('idempotency-key');
  if (idempotencyKey) {
    const existing = await prisma.order.findUnique({ where: { idempotencyKey } });
    if (existing) return NextResponse.json({ code: existing.code, email: existing.email, duplicate: true });
  }

  const byId = variantIndex(products);
  const order = await prisma.order.create({
    data: {
      code: generateOrderCode(),
      idempotencyKey: idempotencyKey || undefined,
      email, phone, name, addressLine1, addressLine2, city, state, pincode,
      subtotalPaise: priced.subtotalPaise,
      discountPaise: priced.discountPaise,
      shippingPaise: priced.shippingPaise,
      taxPaise: priced.taxPaise,
      totalPaise: priced.totalPaise,
      couponCode: discountApplied(priced) ? couponCode : null,
      status: 'PENDING_PAYMENT',
      paymentStatus: 'PENDING_PROVIDER',
      items: {
        create: priced.lines.map((l) => ({
          variantId: byId.get(l.variantId) && isDbVariant(l.variantId) ? l.variantId : undefined,
          productName: splitLabel(l.label).product,
          variantLabel: splitLabel(l.label).variant,
          supplierSku: l.supplierSku,
          unitPricePaise: l.unitPricePaise,
          qty: l.qty,
        })),
      },
      payment: { create: { provider: 'razorpay', amountPaise: priced.totalPaise, status: 'PENDING_PROVIDER' } },
      podFulfilment: { create: { provider: 'qikink', status: 'NOT_SUBMITTED' } },
    },
  });

  return NextResponse.json({ code: order.code, email: order.email }, { status: 201 });
}

function discountApplied(p: { discountPaise: number }): boolean { return p.discountPaise > 0; }
function isDbVariant(_id: string): boolean { return true; } // source==='db' already enforced above
function splitLabel(label: string): { product: string; variant: string | null } {
  const idx = label.indexOf(' (');
  if (idx === -1) return { product: label, variant: null };
  return { product: label.slice(0, idx), variant: label.slice(idx + 2).replace(/\)$/, '') };
}
