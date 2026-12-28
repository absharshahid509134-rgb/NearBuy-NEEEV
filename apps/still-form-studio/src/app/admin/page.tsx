import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';
import { istDayRange, istMonthRange } from '@/lib/admin-utils';

export const dynamic = 'force-dynamic';

interface Stats {
  totalOrders: number;
  todayOrders: number;
  monthOrders: number;
  totalRevenuePaise: number;
  paidOrders: number;
  pendingPayments: number;
  cancelledOrders: number;
  publishedProducts: number;
  draftProducts: number;
  recentOrders: {
    code: string; email: string; totalPaise: number; status: string; paymentStatus: string; paymentMethod: string; createdAt: Date;
  }[];
  bestSellers: { id: string; name: string; slug: string; salesCount: number }[];
}

/**
 * Admin dashboard (Phase 9). Every figure comes from live database
 * aggregates — no sample or estimated numbers are ever shown. Without a
 * database the page says so plainly instead of inventing statistics.
 */
export default async function AdminPage() {
  const session = await requireAdminPage();

  let stats: Stats | null = null;
  let dbError = false;
  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
      const now = new Date();
      const day = istDayRange(now);
      const month = istMonthRange(now);
      const [totalOrders, todayOrders, monthOrders, revenue, paidOrders, pendingPayments, cancelledOrders, publishedProducts, draftProducts, recentOrders, bestSellers] =
        await Promise.all([
          prisma.order.count(),
          prisma.order.count({ where: { createdAt: { gte: day.start, lt: day.end } } }),
          prisma.order.count({ where: { createdAt: { gte: month.start, lt: month.end } } }),
          prisma.order.aggregate({ where: { paymentStatus: 'PAID' }, _sum: { totalPaise: true } }),
          prisma.order.count({ where: { paymentStatus: 'PAID' } }),
          prisma.order.count({ where: { paymentStatus: 'PENDING_PROVIDER', status: { not: 'CANCELLED' } } }),
          prisma.order.count({ where: { status: 'CANCELLED' } }),
          prisma.product.count({ where: { status: 'PUBLISHED' } }),
          prisma.product.count({ where: { status: 'DRAFT' } }),
          prisma.order.findMany({
            orderBy: { createdAt: 'desc' },
            take: 10,
            select: { code: true, email: true, totalPaise: true, status: true, paymentStatus: true, paymentMethod: true, createdAt: true },
          }),
          prisma.product.findMany({
            where: { salesCount: { gt: 0 } },
            orderBy: { salesCount: 'desc' },
            take: 5,
            select: { id: true, name: true, slug: true, salesCount: true },
          }),
        ]);
      stats = {
        totalOrders,
        todayOrders,
        monthOrders,
        totalRevenuePaise: revenue._sum.totalPaise ?? 0,
        paidOrders,
        pendingPayments,
        cancelledOrders,
        publishedProducts,
        draftProducts,
        recentOrders,
        bestSellers,
      };
    } catch {
      dbError = true;
    }
  }

  const cards: { label: string; value: string; href?: string }[] = stats
    ? [
        { label: 'Total orders', value: String(stats.totalOrders), href: '/admin/orders' },
        { label: "Today's orders (IST)", value: String(stats.todayOrders), href: '/admin/orders' },
        { label: 'Orders this month (IST)', value: String(stats.monthOrders), href: '/admin/orders' },
        { label: 'Total revenue (paid)', value: formatINR(stats.totalRevenuePaise) },
        { label: 'Paid orders', value: String(stats.paidOrders), href: '/admin/orders?paymentStatus=PAID' },
        { label: 'Pending payments', value: String(stats.pendingPayments), href: '/admin/orders?paymentStatus=PENDING_PROVIDER' },
        { label: 'Cancelled orders', value: String(stats.cancelledOrders), href: '/admin/orders?status=CANCELLED' },
        { label: 'Products published', value: String(stats.publishedProducts), href: '/admin/products?status=PUBLISHED' },
        { label: 'Products in draft', value: String(stats.draftProducts), href: '/admin/products?status=DRAFT' },
      ]
    : [];

  return (
    <AdminShell session={session} active="dashboard" title="Dashboard" intro="Live figures from the database — nothing here is estimated.">
      {!isDbConfigured() && (
        <p className="notice" role="status">
          Database not configured (DATABASE_URL missing). Statistics will appear here once Postgres is connected,
          migrations have run and the catalogue is imported.
        </p>
      )}
      {dbError && (
        <p className="notice error" role="alert">
          Could not read the database. Check DATABASE_URL and that migrations have run.
        </p>
      )}

      {stats && (
        <>
          <div className="stat-grid">
            {cards.map((c) => (
              <div className="stat-card" key={c.label}>
                <span className="stat-card__label">{c.label}</span>
                {c.href ? (
                  <Link className="stat-card__value" href={c.href}>
                    {c.value}
                  </Link>
                ) : (
                  <span className="stat-card__value">{c.value}</span>
                )}
              </div>
            ))}
          </div>

          <div className="admin-columns">
            <section>
              <h2 style={{ fontSize: 24 }}>Recent orders</h2>
              {stats.recentOrders.length === 0 ? (
                <p className="muted" style={{ marginTop: 12 }}>No orders yet.</p>
              ) : (
                <table>
                  <thead>
                    <tr><th>Code</th><th>Customer</th><th>Total</th><th>Status</th><th>Placed</th></tr>
                  </thead>
                  <tbody>
                    {stats.recentOrders.map((o) => (
                      <tr key={o.code}>
                        <td>
                          <Link href={`/admin/orders/${o.code}`}>{o.code}</Link>
                        </td>
                        <td>{o.email}</td>
                        <td className="price">{formatINR(o.totalPaise)}</td>
                        <td>
                          {o.status.replaceAll('_', ' ')}
                          <span className="muted"> · {o.paymentMethod}</span>
                        </td>
                        <td>{o.createdAt.toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p style={{ marginTop: 12 }}>
                <Link href="/admin/orders">View all orders →</Link>
              </p>
            </section>

            <section>
              <h2 style={{ fontSize: 24 }}>Best-selling products</h2>
              {stats.bestSellers.length === 0 ? (
                <p className="muted" style={{ marginTop: 12 }}>
                  No paid sales recorded yet — best sellers appear here automatically once real orders are paid.
                </p>
              ) : (
                <table>
                  <thead>
                    <tr><th>Product</th><th>Paid units</th></tr>
                  </thead>
                  <tbody>
                    {stats.bestSellers.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <Link href={`/admin/products/${p.id}/edit`}>{p.name}</Link>
                        </td>
                        <td className="price">{p.salesCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}
    </AdminShell>
  );
}
