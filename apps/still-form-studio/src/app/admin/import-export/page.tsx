import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { ImportExport } from '@/components/admin/ImportExport';
import { isDbConfigured } from '@/lib/catalogue';

export const dynamic = 'force-dynamic';

export default async function AdminImportExportPage() {
  const session = await requireAdminPage('ADMIN');
  return (
    <AdminShell session={session} active="import-export" title="Import / Export" intro="CSV catalogue tools. Imports are validated fully before anything is written.">
      {!isDbConfigured() && (
        <p className="notice error" role="alert">
          Database not configured — imports and exports need Postgres (DATABASE_URL + migrations).
        </p>
      )}
      <ImportExport />
      <p className="muted" style={{ marginTop: 16 }}>
        The 151-product master manifest can also be imported headlessly with{' '}
        <code>npm run catalogue:import-master -- --apply</code> and exported with{' '}
        <code>npm run catalogue:export</code>.
      </p>
    </AdminShell>
  );
}
