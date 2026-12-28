import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { CustomerStatusToggle } from '@/components/admin/CustomerStatusToggle';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ email: string }> }) {
  const session = await requireAdminPage();
  const { email } = await params;
  const cleanEmail = decodeURIComponent(email).trim().toLowerCase();

  if (!isDbConfigured()) {
    return (
      <AdminShell session={session} active="customers" title="Customer">
        <p className="notice error" role="alert">Database not configured — customer details cannot be loaded.</p>
      </AdminShell>
    );
  }

  const { prisma } = await import('@/lib/prisma');
  const [user, orders] = await Promise.all([
    prisma.user.findUnique({ where: { email: cleanEmail }, include: { addresses: { orderBy: { createdAt: 'desc' } } } }),
    prisma.order.findMany({
      where: { email: cleanEmail },
      orderBy: { createdAt: 'desc' },
      include: { items: true, podFulfilment: { select: { status: true } } },
    }),
  ]);
  if (!user && orders.length === 0) notFound();

  const paidSpent = orders.filter((o) => o.paymentStatus === 'PAID').reduce((sum, o) => sum + o.totalPaise, 0);
  const latestPhone = orders.find((o) => o.phone)?.phone ?? null;
  // Distinct shipping addresses from orders (guest checkouts have no Address rows).
  const orderAddresses = new Map<string, string>();
  for (const o of orders) {
    const key = `${o.houseFlat ?? o.addressLine1}|${o.streetArea ?? ''}|${o.city}|${o.pincode}`;
    if (!orderAddresses.has(key)) {
      orderAddresses.set(
        key,
        `${o.houseFlat ?? o.addressLine1}${o.streetArea ? `, ${o.streetArea}` : ''}${o.landmark ? ` (near ${o.landmark})` : ''}, ${o.city}, ${o.state} ${o.pincode}, ${o.country}`,
      );
    }
  }

  return (
    <AdminShell session={session} active="customers" title={user?.name ?? cleanEmail} intro={cleanEmail}>
      <p style={{ marginBottom: 16 }}>
        <Link href="/admin/customers">← All customers</Link>
      </p>

      <div className="admin-columns admin-columns--wide">
        <div>
          <section className="checkout-section">
            <h2>Contact &amp; account</h2>
            <dl className="detail-list">
              <div><dt>Email</dt><dd>{cleanEmail}</dd></div>
              <div><dt>Name</dt><dd>{user?.name ?? orders[0]?.name ?? '—'}</dd></div>
              <div><dt>Mobile</dt><dd>{latestPhone ?? '—'}</dd></div>
              <div><dt>Type</dt><dd>{user ? `Registered account (${user.role})` : 'Guest checkout only'}</dd></div>
              <div>
                <dt>Account status</dt>
                <dd>
                  {user ? (user.isActive ? 'Active' : 'Deactivated') : 'No account — status applies to registered accounts only'}
                  {user && session.role === 'ADMIN' && (
                    <> · <CustomerStatusToggle email={cleanEmail} isActive={user.isActive} /></>
                  )}
                </dd>
              </div>
              <div><dt>Orders</dt><dd>{orders.length} ({orders.filter((o) => o.paymentStatus === 'PAID').length} paid)</dd></div>
              <div><dt>Total spent (paid)</dt><dd className="price">{formatINR(paidSpent)}</dd></div>
              {user && <div><dt>Account since</dt><dd>{user.createdAt.toLocaleDateString('en-IN')}</dd></div>}
            </dl>
          </section>

          <section className="checkout-section">
            <h2>Shipping addresses</h2>
            {user && user.addresses.length > 0 ? (
              <ul className="admin-plain-list">
                {user.addresses.map((a) => (
                  <li key={a.id}>
                    {a.line1}{a.line2 ? `, ${a.line2}` : ''}{a.landmark ? ` (near ${a.landmark})` : ''}, {a.city}, {a.state} {a.pincode}, {a.country}
                    {a.isDefault ? <span className="muted"> · default</span> : null}
                  </li>
                ))}
              </ul>
            ) : orderAddresses.size > 0 ? (
              <ul className="admin-plain-list">
                {[...orderAddresses.values()].map((a) => <li key={a}>{a}</li>)}
              </ul>
            ) : (
              <p className="muted">No addresses on record.</p>
            )}
          </section>
        </div>

        <section className="checkout-section">
          <h2>Order history</h2>
          {orders.length === 0 ? (
            <p className="muted">This account has no orders yet.</p>
          ) : (
            <table>
              <thead><tr><th>Order</th><th>Items</th><th>Total</th><th>Status</th><th>Placed</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/admin/orders/${o.code}`}>{o.code}</Link></td>
                    <td>{o.items.reduce((n, i) => n + i.qty, 0)}</td>
                    <td className="price">{formatINR(o.totalPaise)}</td>
                    <td>
                      {o.status.replaceAll('_', ' ')}
                      <br />
                      <span className="muted" style={{ fontSize: 13 }}>
                        {o.paymentStatus.replaceAll('_', ' ')} · POD {o.podFulfilment?.status.replaceAll('_', ' ') ?? '—'}
                      </span>
                    </td>
                    <td>{o.createdAt.toLocaleDateString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
