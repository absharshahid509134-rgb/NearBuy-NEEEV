import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-guard';
import { parsePagination, pageCount, ORDER_STATUSES, PAYMENT_STATUSES } from '@/lib/admin-utils';
import { isDbConfigured } from '@/lib/catalogue';

export async function GET(req: Request) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const url = new URL(req.url);
  const { page, pageSize, skip, take } = parsePagination(url.searchParams);
  const q = (url.searchParams.get('q') ?? '').trim();
  const status = (url.searchParams.get('status') ?? '').trim().toUpperCase();
  const paymentStatus = (url.searchParams.get('paymentStatus') ?? '').trim().toUpperCase();
  const paymentMethod = (url.searchParams.get('paymentMethod') ?? '').trim().toUpperCase();
  const fromRaw = url.searchParams.get('from') ?? '';
  const toRaw = url.searchParams.get('to') ?? '';
  const from = /^\d{4}-\d{2}-\d{2}$/.test(fromRaw) ? new Date(`${fromRaw}T00:00:00.000Z`) : null;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(toRaw) ? new Date(`${toRaw}T23:59:59.999Z`) : null;

  const where = {
    ...(q
      ? {
          OR: [
            { code: { contains: q, mode: 'insensitive' as const } },
            { email: { contains: q, mode: 'insensitive' as const } },
            { name: { contains: q, mode: 'insensitive' as const } },
            { phone: { contains: q } },
          ],
        }
      : {}),
    ...((ORDER_STATUSES as readonly string[]).includes(status) ? { status: status as (typeof ORDER_STATUSES)[number] } : {}),
    ...((PAYMENT_STATUSES as readonly string[]).includes(paymentStatus) ? { paymentStatus: paymentStatus as (typeof PAYMENT_STATUSES)[number] } : {}),
    ...(paymentMethod === 'RAZORPAY' || paymentMethod === 'COD' ? { paymentMethod } : {}),
    ...(from || to ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
  };

  const { prisma } = await import('@/lib/prisma');
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
      select: {
        id: true, code: true, email: true, name: true, phone: true,
        status: true, paymentStatus: true, paymentMethod: true,
        totalPaise: true, createdAt: true,
        _count: { select: { items: true } },
        podFulfilment: { select: { status: true, trackingCode: true, awb: true } },
      },
    }),
  ]);

  return NextResponse.json({
    orders: orders.map((o) => ({ ...o, itemCount: o._count.items, _count: undefined })),
    total,
    page,
    pageSize,
    pages: pageCount(total, pageSize),
  });
}
