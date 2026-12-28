import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { canTransitionOrder, ORDER_STATUSES, POD_STATUSES } from '@/lib/admin-utils';
import { isDbConfigured } from '@/lib/catalogue';

type Ctx = { params: Promise<{ code: string }> };
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function GET(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  const { code } = await ctx.params;

  const { prisma } = await import('@/lib/prisma');
  const order = await prisma.order.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      items: { include: { variant: { select: { productId: true, sku: true } } } },
      payment: true,
      podFulfilment: true,
    },
  });
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  return NextResponse.json({ order });
}

/**
 * Admin order updates (STAFF + ADMIN). Accepted fields (all optional):
 *   status          — must pass canTransitionOrder(); PAID cannot be set by
 *                     hand for Razorpay orders (signature-verified only).
 *   podStatus       — Qikink fulfilment status enum.
 *   trackingCode / awb
 *   internalNotes   — private notes (never customer-visible).
 *   cancellationReason — recorded with a CANCELLED transition.
 *   refundRequested + refundReason — track a customer refund request.
 * COD + DELIVERED marks cash collected (payment PAID, sales counted once).
 * Every change is audit-logged with field names (no customer PII/secrets).
 */
export async function PATCH(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req, { write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const { code } = await ctx.params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });

  const { prisma } = await import('@/lib/prisma');
  const order = await prisma.order.findUnique({
    where: { code: code.toUpperCase() },
    include: { items: { include: { variant: { select: { productId: true } } } }, payment: true, podFulfilment: true },
  });
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

  const changed: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const orderData: any = {};
  let podData: { status?: (typeof POD_STATUSES)[number]; trackingCode?: string | null; awb?: string | null } | null = null;
  let codCollected = false;

  if ('status' in body) {
    const to = str(body.status, 30).toUpperCase();
    if (!(ORDER_STATUSES as readonly string[]).includes(to)) {
      return NextResponse.json({ error: 'Unknown order status.' }, { status: 422 });
    }
    if (to !== order.status) {
      if (to === 'PAID' && order.paymentMethod !== 'COD') {
        return NextResponse.json(
          { error: 'Online orders become PAID only through verified Razorpay confirmation — an admin cannot mark them paid by hand.' },
          { status: 409 },
        );
      }
      if (!canTransitionOrder(order.status, to, { paymentMethod: order.paymentMethod })) {
        return NextResponse.json(
          { error: `Cannot move an order from ${order.status.replaceAll('_', ' ')} to ${to.replaceAll('_', ' ')}.` },
          { status: 409 },
        );
      }
      orderData.status = to;
      changed.push(`status:${order.status}->${to}`);
      if (to === 'CANCELLED') {
        orderData.cancelledAt = new Date();
        orderData.cancellationReason = str(body.cancellationReason, 500) || order.cancellationReason;
      }
      if (to === 'REFUND_PENDING') {
        orderData.refundRequested = true;
        orderData.refundRequestedAt = order.refundRequestedAt ?? new Date();
        orderData.refundReason = str(body.refundReason, 500) || order.refundReason;
      }
      if (to === 'REFUNDED') {
        orderData.paymentStatus = 'REFUNDED';
      }
      if (to === 'DELIVERED' && order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID') {
        orderData.paymentStatus = 'PAID';
        codCollected = true;
        changed.push('codCollected');
      }
    }
  }

  if ('cancellationReason' in body) {
    orderData.cancellationReason = str(body.cancellationReason, 500) || null;
    changed.push('cancellationReason');
  }
  if ('internalNotes' in body) {
    orderData.internalNotes = str(body.internalNotes, 2000) || null;
    changed.push('internalNotes');
  }
  if ('refundRequested' in body) {
    orderData.refundRequested = body.refundRequested === true;
    orderData.refundRequestedAt = body.refundRequested === true ? (order.refundRequestedAt ?? new Date()) : null;
    changed.push('refundRequested');
  }
  if ('refundReason' in body) {
    orderData.refundReason = str(body.refundReason, 500) || null;
    changed.push('refundReason');
  }

  if ('podStatus' in body || 'trackingCode' in body || 'awb' in body) {
    podData = {};
    if ('podStatus' in body) {
      const s = str(body.podStatus, 30).toUpperCase();
      if (!(POD_STATUSES as readonly string[]).includes(s)) {
        return NextResponse.json({ error: 'Unknown fulfilment status.' }, { status: 422 });
      }
      podData.status = s as (typeof POD_STATUSES)[number];
      changed.push(`podStatus:${order.podFulfilment?.status ?? 'none'}->${s}`);
    }
    if ('trackingCode' in body) {
      podData.trackingCode = str(body.trackingCode, 64) || null;
      changed.push('trackingCode');
    }
    if ('awb' in body) {
      podData.awb = str(body.awb, 64) || null;
      changed.push('awb');
    }
  }

  if (changed.length === 0) {
    return NextResponse.json({ error: 'Nothing to update was supplied.' }, { status: 422 });
  }

  await prisma.$transaction(async (tx) => {
    if (Object.keys(orderData).length > 0) {
      await tx.order.update({ where: { id: order.id }, data: orderData });
    }
    if (podData) {
      if (order.podFulfilment) {
        await tx.podFulfilment.update({ where: { orderId: order.id }, data: podData });
      } else {
        await tx.podFulfilment.create({ data: { orderId: order.id, provider: 'qikink', ...podData } });
      }
    }
    if (codCollected) {
      if (order.payment) {
        await tx.payment.update({ where: { orderId: order.id }, data: { status: 'PAID' } });
      }
      const byProduct = new Map<string, number>();
      for (const item of order.items) {
        const pid = item.variant?.productId;
        if (pid) byProduct.set(pid, (byProduct.get(pid) ?? 0) + item.qty);
      }
      for (const [pid, qty] of byProduct) {
        await tx.product.update({ where: { id: pid }, data: { salesCount: { increment: qty } } });
      }
    }
    if (orderData.status === 'REFUNDED' && order.payment) {
      await tx.payment.update({ where: { orderId: order.id }, data: { status: 'REFUNDED' } });
    }
  });

  const updated = await prisma.order.findUnique({
    where: { id: order.id },
    include: { items: true, payment: true, podFulfilment: true },
  });

  await audit(guard.session, 'order.updated', { orderCode: order.code, changed });
  return NextResponse.json({ order: updated, changed });
}
