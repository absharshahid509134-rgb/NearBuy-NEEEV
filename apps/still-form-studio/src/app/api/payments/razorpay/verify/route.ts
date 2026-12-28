import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/catalogue';
import { razorpayConfigFromEnv, verifyCheckoutSignature } from '@/lib/providers/razorpay';

/**
 * Verify a Razorpay checkout completion server-side.
 *
 * The browser's "payment done" callback is NEVER trusted on its own: we
 * recompute HMAC-SHA256(orderId|paymentId) with the key SECRET and compare
 * in constant time. Only then is the order marked paid, the payment id
 * recorded, and Product.salesCount incremented by the real paid quantities
 * (Phase 4 best-sellers rule — counts move only on confirmed payment).
 *
 * (A Razorpay webhook remains the belt-and-braces confirmation path; this
 * endpoint covers the synchronous checkout return.)
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const razorpayOrderId = typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId : '';
  const razorpayPaymentId = typeof body.razorpayPaymentId === 'string' ? body.razorpayPaymentId : '';
  const razorpaySignature = typeof body.razorpaySignature === 'string' ? body.razorpaySignature : '';
  if (!code || !email || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return NextResponse.json({ error: 'Missing payment details.' }, { status: 422 });
  }

  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Payments are not live yet.' }, { status: 503 });
  }

  const cfg = razorpayConfigFromEnv();
  const genuine = verifyCheckoutSignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    keySecret: cfg.keySecret,
  });
  if (!genuine) {
    return NextResponse.json({ error: 'Payment could not be verified. If money left your account, write to us with your order code.' }, { status: 422 });
  }

  const { prisma } = await import('@/lib/prisma');
  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      payment: true,
      items: { include: { variant: { select: { productId: true } } } },
    },
  });
  if (!order || order.email.toLowerCase() !== email) {
    return NextResponse.json({ error: 'We could not find that order with the email provided.' }, { status: 404 });
  }
  if (order.paymentMethod !== 'RAZORPAY' || !order.payment) {
    return NextResponse.json({ error: 'This order has no online payment to verify.' }, { status: 422 });
  }
  if (order.payment.providerOrderId !== razorpayOrderId) {
    return NextResponse.json({ error: 'Payment does not match this order.' }, { status: 422 });
  }
  if (order.paymentStatus === 'PAID') {
    // Replay of an already-processed callback: idempotent success.
    return NextResponse.json({ code: order.code, status: 'PAID', duplicate: true });
  }

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { orderId: order.id },
      data: { status: 'PAID', providerPaymentId: razorpayPaymentId },
    });
    await tx.order.update({
      where: { id: order.id },
      data: { status: 'PAID', paymentStatus: 'PAID' },
    });
    // Real sales only: increment per-product paid quantities, once.
    const byProduct = new Map<string, number>();
    for (const item of order.items) {
      const productId = item.variant?.productId;
      if (productId) byProduct.set(productId, (byProduct.get(productId) ?? 0) + item.qty);
    }
    for (const [productId, qty] of byProduct) {
      await tx.product.update({ where: { id: productId }, data: { salesCount: { increment: qty } } });
    }
  });

  return NextResponse.json({ code: order.code, status: 'PAID' });
}
