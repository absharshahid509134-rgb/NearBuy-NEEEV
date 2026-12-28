import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { isDbConfigured } from '@/lib/catalogue';

type Ctx = { params: Promise<{ email: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  const { email } = await ctx.params;
  const cleanEmail = decodeURIComponent(email).trim().toLowerCase();

  const { prisma } = await import('@/lib/prisma');
  const [user, orders] = await Promise.all([
    prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { addresses: { orderBy: { createdAt: 'desc' } } },
    }),
    prisma.order.findMany({
      where: { email: cleanEmail },
      orderBy: { createdAt: 'desc' },
      include: { items: true, payment: { select: { provider: true, status: true } }, podFulfilment: { select: { status: true } } },
    }),
  ]);
  if (!user && orders.length === 0) {
    return NextResponse.json({ error: 'Customer not found.' }, { status: 404 });
  }
  return NextResponse.json({ customer: { user, orders } });
}

/** Toggle a registered account's active status (ADMIN only; guests have no account to toggle). */
export async function PATCH(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const { email } = await ctx.params;
  const cleanEmail = decodeURIComponent(email).trim().toLowerCase();
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.isActive !== 'boolean') {
    return NextResponse.json({ error: 'Send { isActive: true | false }.' }, { status: 422 });
  }

  const { prisma } = await import('@/lib/prisma');
  const user = await prisma.user.findUnique({ where: { email: cleanEmail }, select: { id: true } });
  if (!user) {
    return NextResponse.json(
      { error: 'This customer has no account (guest checkout only) — there is no account status to change.' },
      { status: 404 },
    );
  }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { isActive: body.isActive },
    select: { id: true, email: true, isActive: true },
  });
  await audit(guard.session, 'customer.status_changed', { email: cleanEmail, isActive: body.isActive });
  return NextResponse.json({ customer: updated });
}
