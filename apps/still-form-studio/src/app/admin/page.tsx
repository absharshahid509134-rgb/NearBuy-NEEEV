import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ADMIN_COOKIE, verifyAdminToken } from '@/lib/auth';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const store = await cookies();
  if (!verifyAdminToken(store.get(ADMIN_COOKIE)?.value)) {
    redirect('/admin/login');
  }

  let orders: { code: string; email: string; totalPaise: number; status: string; paymentStatus: string; createdAt: Date }[] = [];
  let dbError = false;
  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
      orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 50 });
    } catch {
      dbError = true;
    }
  }

  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Admin — Orders</h1>
        <p style={{ marginTop: 8 }}><Link className="link-arrow" href="/admin/products">Master catalogue (151 products) →</Link></p>
      </header>
      {!isDbConfigured() && (
        <p className="notice" role="status">Database not configured (DATABASE_URL missing). Orders will appear here once Postgres is connected and the catalogue imported.</p>
      )}
      {dbError && <p className="notice error" role="alert">Could not load orders from the database. Check DATABASE_URL and migrations.</p>}
      {isDbConfigured() && !dbError && orders.length === 0 && <p>No orders yet.</p>}
      {orders.length > 0 && (
        <table>
          <thead><tr><th>Code</th><th>Email</th><th>Total</th><th>Status</th><th>Payment</th><th>Placed</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.code}>
                <td><Link href={`/orders/${o.code}?email=${encodeURIComponent(o.email)}`}>{o.code}</Link></td>
                <td>{o.email}</td>
                <td>{formatINR(o.totalPaise)}</td>
                <td>{o.status.replaceAll('_', ' ')}</td>
                <td>{o.paymentStatus.replaceAll('_', ' ')}</td>
                <td>{o.createdAt.toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <form action="/api/admin/logout" method="post">
        <p><button className="btn btn--outline" type="submit">Sign out</button></p>
      </form>
    </div>
  );
}
