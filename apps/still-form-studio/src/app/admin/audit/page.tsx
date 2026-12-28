import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { isDbConfigured } from '@/lib/catalogue';

export const dynamic = 'force-dynamic';

/**
 * Audit log viewer (ADMIN only). Records contain operational metadata
 * (actor, action, changed fields) — never passwords, tokens or secrets.
 */
export default async function AdminAuditPage() {
  const session = await requireAdminPage('ADMIN');
  let logs: { id: string; actor: string; action: string; meta: unknown; createdAt: Date }[] = [];
  let dbError = false;

  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
      logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 100 });
    } catch {
      dbError = true;
    }
  }

  return (
    <AdminShell session={session} active="audit" title="Audit Log" intro="Most recent 100 admin actions, newest first.">
      {!isDbConfigured() && <p className="notice" role="status">Database not configured — audit records are stored in Postgres, so this activates with it.</p>}
      {dbError && <p className="notice error" role="alert">Could not read the database. Check DATABASE_URL and migrations.</p>}
      {isDbConfigured() && !dbError && logs.length === 0 && (
        <p className="empty-state">No audit records yet. Sign-ins and admin changes will appear here.</p>
      )}
      {logs.length > 0 && (
        <table>
          <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{l.createdAt.toLocaleString('en-IN')}</td>
                <td>{l.actor}</td>
                <td><code>{l.action}</code></td>
                <td className="muted" style={{ fontSize: 13 }}>{l.meta ? JSON.stringify(l.meta) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </AdminShell>
  );
}
