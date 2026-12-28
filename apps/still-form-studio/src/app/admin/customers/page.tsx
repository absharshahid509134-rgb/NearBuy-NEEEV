import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { aggregateCustomers } from '@/lib/admin-customers';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';
import { pageCount } from '@/lib/admin-utils';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const q = (params.q ?? '').trim();
  const page = Math.max(1, Number(params.page ?? '1') || 1);
  const pageSize = 25;

  let all: Awaited<ReturnType<typeof aggregateCustomers>> = [];
  let dbError = false;
  if (isDbConfigured()) {
    try {
      all = await aggregateCustomers(q);
    } catch {
      dbError = true;
    }
  }
  const total = all.length;
  const pages = pageCount(total, pageSize);
  const rows = all.slice((page - 1) * pageSize, page * pageSize);

  return (
    <AdminShell session={session} active="customers" title="Customers" intro="Registered accounts and guest buyers, from real order records. Spend counts paid orders only.">
      {!isDbConfigured() && <p className="notice" role="status">Database not configured — the customer directory activates once Postgres is connected.</p>}
      {dbError && <p className="notice error" role="alert">Could not read the database. Check DATABASE_URL and migrations.</p>}

      <form className="admin-filter" method="get" action="/admin/customers">
        <input name="q" defaultValue={q} placeholder="Search email or name" aria-label="Search customers" />
        <button className="btn btn--outline btn--sm" type="submit">Search</button>
      </form>

      {isDbConfigured() && !dbError && rows.length === 0 && <p className="empty-state">No customers yet.</p>}

      {rows.length > 0 && (
        <>
          <table>
            <thead><tr><th>Customer</th><th>Type</th><th>Account status</th><th>Orders</th><th>Total spent (paid)</th><th>Last order</th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.email}>
                  <td>
                    <Link href={`/admin/customers/${encodeURIComponent(c.email)}`}>{c.name ?? c.email}</Link>
                    <br />
                    <span className="muted" style={{ fontSize: 13 }}>{c.email}{c.phone ? ` · ${c.phone}` : ''}</span>
                  </td>
                  <td>{c.source === 'account' ? 'Account' : 'Guest checkout'}</td>
                  <td>
                    {c.isActive == null ? <span className="muted">No account</span> : c.isActive ? 'Active' : 'Deactivated'}
                  </td>
                  <td>{c.orderCount} ({c.paidOrderCount} paid)</td>
                  <td className="price">{formatINR(c.totalSpentPaise)}</td>
                  <td>{c.lastOrderAt ? c.lastOrderAt.toLocaleDateString('en-IN') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 12 }}>
            {total} customer(s) · Page {page} of {pages}{' '}
            {page > 1 && <Link href={`/admin/customers?q=${encodeURIComponent(q)}&page=${page - 1}`}>← Prev</Link>}{' '}
            {page < pages && <Link href={`/admin/customers?q=${encodeURIComponent(q)}&page=${page + 1}`}>Next →</Link>}
          </p>
        </>
      )}
    </AdminShell>
  );
}
