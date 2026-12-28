import Link from 'next/link';
import type { AdminSession } from '@/lib/admin-guard';

/**
 * Shared admin chrome (Phase 9): section nav with role-aware links and
 * sign-out. Every admin page renders inside this shell after
 * requireAdminPage() — the login page intentionally does not use it.
 */
const NAV = [
  { href: '/admin', label: 'Dashboard', key: 'dashboard', adminOnly: false },
  { href: '/admin/products', label: 'Products', key: 'products', adminOnly: false },
  { href: '/admin/categories', label: 'Categories', key: 'categories', adminOnly: false },
  { href: '/admin/orders', label: 'Orders', key: 'orders', adminOnly: false },
  { href: '/admin/customers', label: 'Customers', key: 'customers', adminOnly: false },
  { href: '/admin/import-export', label: 'Import / Export', key: 'import-export', adminOnly: true },
  { href: '/admin/audit', label: 'Audit Log', key: 'audit', adminOnly: true },
] as const;

export function AdminShell({
  session,
  active,
  title,
  intro,
  children,
}: {
  session: AdminSession;
  active: string;
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="wrap admin-shell">
      <div className="admin-topbar">
        <div>
          <p className="breadcrumbs">Admin · {session.role}</p>
          <h1>{title}</h1>
          {intro && <p className="lede" style={{ marginTop: 8 }}>{intro}</p>}
        </div>
        <form action="/api/admin/logout" method="post" className="admin-signout">
          <span className="muted" style={{ fontSize: 13 }}>{session.email}</span>
          <button className="btn btn--outline btn--sm" type="submit">
            Sign out
          </button>
        </form>
      </div>

      <nav className="admin-nav" aria-label="Admin sections">
        {NAV.filter((item) => !item.adminOnly || session.role === 'ADMIN').map((item) => (
          <Link
            key={item.key}
            href={item.href}
            className={`admin-nav__link${active === item.key ? ' is-active' : ''}`}
            aria-current={active === item.key ? 'page' : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {children}
    </div>
  );
}
