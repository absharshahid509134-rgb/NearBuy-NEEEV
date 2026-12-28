import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';
import { ORDER_STATUSES, PAYMENT_STATUSES, pageCount } from '@/lib/admin-utils';

export const dynamic = 'force-dynamic';

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; paymentStatus?: string; paymentMethod?: string; from?: string; to?: string; page?: string }>;
}) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const q = (params.q ?? '').trim();
  const status = (params.status ?? '').toUpperCase();
  const paymentStatus = (params.paymentStatus ?? '').toUpperCase();
  const paymentMethod = (params.paymentMethod ?? '').toUpperCase();
  const from = params.from ?? '';
  const to = params.to ?? '';
  const page = Math.max(1, Number(params.page ?? '1') || 1);
  const pageSize = 25;

  let orders: {
    code: string; email: string; name: string; status: string; paymentStatus: string; paymentMethod: string;
    totalPaise: number; createdAt: Date; refundRequested: boolean;
    items: { qty: number }[]; podFulfilment: { status: string; trackingCode: string | null } | null;
  }[] = [];
  let total = 0;
  let dbError = false;

  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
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
        ...(/^\d{4}-\d{2}-\d{2}$/.test(from) || /^\d{4}-\d{2}-\d{2}$/.test(to)
          ? {
              createdAt: {
                ...(/^\d{4}-\d{2}-\d{2}$/.test(from) ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
                ...(/^\d{4}-\d{2}-\d{2}$/.test(to) ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
              },
            }
          : {}),
      };
      [total, orders] = await Promise.all([
        prisma.order.count({ where }),
        prisma.order.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
          select: {
            code: true, email: true, name: true, status: true, paymentStatus: true, paymentMethod: true,
            totalPaise: true, createdAt: true, refundRequested: true,
            items: { select: { qty: true } },
            podFulfilment: { select: { status: true, trackingCode: true } },
          },
        }),
      ]);
    } catch {
      dbError = true;
    }
  }

  const pages = pageCount(total, pageSize);
  const pageHref = (p: number) => {
    const qs = new URLSearchParams({ page: String(p) });
    if (q) qs.set('q', q);
    if (status) qs.set('status', status);
    if (paymentStatus) qs.set('paymentStatus', paymentStatus);
    if (paymentMethod) qs.set('paymentMethod', paymentMethod);
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    return `/admin/orders?${qs.toString()}`;
  };

  return (
    <AdminShell session={session} active="orders" title="Orders" intro="Search by order code, customer, email or phone; filter by status, payment and date.">
      {!isDbConfigured() && <p className="notice" role="status">Database not configured — orders appear here once Postgres is connected.</p>}
      {dbError && <p className="notice error" role="alert">Could not read the database. Check DATABASE_URL and migrations.</p>}

      <form className="admin-filter" method="get" action="/admin/orders">
        <input name="q" defaultValue={q} placeholder="Search code / email / name / phone" aria-label="Search orders" />
        <select name="status" defaultValue={status} aria-label="Order status">
          <option value="">All order statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
        </select>
        <select name="paymentStatus" defaultValue={paymentStatus} aria-label="Payment status">
          <option value="">All payment statuses</option>
          {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
        </select>
        <select name="paymentMethod" defaultValue={paymentMethod} aria-label="Payment method">
          <option value="">All methods</option>
          <option value="RAZORPAY">Razorpay online</option>
          <option value="COD">Cash on Delivery</option>
        </select>
        <input type="date" name="from" defaultValue={from} aria-label="From date" />
        <input type="date" name="to" defaultValue={to} aria-label="To date" />
        <button className="btn btn--outline btn--sm" type="submit">Filter</button>
      </form>

      {isDbConfigured() && !dbError && orders.length === 0 && <p className="empty-state">No orders match these filters.</p>}

      {orders.length > 0 && (
        <>
          <table>
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Fulfilment</th><th>Placed</th></tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.code}>
                  <td>
                    <Link href={`/admin/orders/${o.code}`}>{o.code}</Link>
                    {o.refundRequested && <span className="status-pill status-pill--refund">Refund requested</span>}
                    <br />
                    <span className="muted" style={{ fontSize: 13 }}>{o.status.replaceAll('_', ' ')}</span>
                  </td>
                  <td>{o.name}<br /><span className="muted" style={{ fontSize: 13 }}>{o.email}</span></td>
                  <td>{o.items.reduce((n, i) => n + i.qty, 0)}</td>
                  <td className="price">{formatINR(o.totalPaise)}</td>
                  <td>
                    {o.paymentStatus.replaceAll('_', ' ')}
                    <br />
                    <span className="muted" style={{ fontSize: 13 }}>{o.paymentMethod === 'COD' ? 'COD' : 'Razorpay'}</span>
                  </td>
                  <td>
                    {o.podFulfilment ? o.podFulfilment.status.replaceAll('_', ' ') : '—'}
                    {o.podFulfilment?.trackingCode ? <><br /><span className="muted" style={{ fontSize: 13 }}>{o.podFulfilment.trackingCode}</span></> : null}
                  </td>
                  <td>{o.createdAt.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 12 }}>
            {total} order(s) · Page {page} of {pages}{' '}
            {page > 1 && <Link href={pageHref(page - 1)}>← Prev</Link>}{' '}
            {page < pages && <Link href={pageHref(page + 1)}>Next →</Link>}
          </p>
        </>
      )}
    </AdminShell>
  );
}
