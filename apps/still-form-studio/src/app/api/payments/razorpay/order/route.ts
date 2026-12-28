import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/catalogue';
import { razorpayConfigured } from '@/lib/store-config';
import { ensureRazorpayCheckoutForOrder, ProviderNotConfiguredError } from '@/lib/razorpay-checkout';

/**
 * (Re)start Razorpay payment for an existing unpaid order — used by the
 * "Pay now" retry on the order page. Requires the order code + the email
 * used at checkout (same gate as order tracking). Never creates an order,
 * never changes the stored total.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!code || !email) return NextResponse.json({ error: 'Order code and email are required.' }, { status: 422 });

  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Payments are not live yet.' }, { status: 503 });
  }
  if (!razorpayConfigured()) {
    return NextResponse.json({ error: 'Online payments are not configured yet.' }, { status: 503 });
  }

  const { prisma } = await import('@/lib/prisma');
  const order = await prisma.order.findUnique({
    where: { code },
    include: { payment: { select: { providerOrderId: true, provider: true } } },
  });
  if (!order || order.email.toLowerCase() !== email) {
    return NextResponse.json({ error: 'We could not find that order with the email provided.' }, { status: 404 });
  }
  if (order.paymentMethod !== 'RAZORPAY') {
    return NextResponse.json({ error: 'This order is cash on delivery and needs no online payment.' }, { status: 422 });
  }
  if (order.status !== 'PENDING_PAYMENT' || order.paymentStatus === 'PAID') {
    return NextResponse.json({ error: 'This order has already been paid.' }, { status: 409 });
  }

  try {
    const payment = await ensureRazorpayCheckoutForOrder(order);
    return NextResponse.json({ code: order.code, payment });
  } catch (err) {
    if (err instanceof ProviderNotConfiguredError) {
      return NextResponse.json({ error: 'Online payments are not configured yet.' }, { status: 503 });
    }
    return NextResponse.json({ error: 'Could not start payment just now. Please try again in a moment.' }, { status: 502 });
  }
}
