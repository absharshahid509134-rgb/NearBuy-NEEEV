import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ADMIN_COOKIE, verifyAdminToken } from '@/lib/auth';
import { isDbConfigured } from '@/lib/catalogue';
import { MASTER_CATALOGUE, validateMasterCatalogue } from '@/lib/master-catalogue';

export const dynamic = 'force-dynamic';

/**
 * Admin catalogue manifest. Product count must match the uploaded master
 * catalogue (151). With a database: live DB counts (drafts included).
 * Without: expected counts from the manifest, clearly labelled.
 */
export default async function AdminProductsPage() {
  const store = await cookies();
  if (!verifyAdminToken(store.get(ADMIN_COOKIE)?.value)) {
    redirect('/admin/login');
  }

  const manifest = validateMasterCatalogue();
  let dbTotal: number | null = null;
  let dbDrafts: number | null = null;
  let dbPublished: number | null = null;
  let dbError = false;

  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
      const [total, drafts, published] = await Promise.all([
        prisma.product.count({ where: { sourceRow: { not: null } } }),
        prisma.product.count({ where: { sourceRow: { not: null }, status: 'DRAFT' } }),
        prisma.product.count({ where: { sourceRow: { not: null }, status: 'PUBLISHED' } }),
      ]);
      dbTotal = total;
      dbDrafts = drafts;
      dbPublished = published;
    } catch {
      dbError = true;
    }
  }

  const countMatches = dbTotal != null && dbTotal === 151;

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="breadcrumbs"><Link href="/admin">Admin</Link> · Products</p>
        <h1>Master Catalogue</h1>
        <p className="lede">
          {dbTotal != null
            ? `${dbTotal} imported products in the database (expected 151).`
            : `Expected catalogue: 151 products. Import with: npm run catalogue:import-master -- --apply`}
        </p>
      </header>

      {dbError && (
        <p className="notice error" role="alert">Could not read the database. Check DATABASE_URL and that migrations have run.</p>
      )}
      {dbTotal != null && !countMatches && (
        <p className="notice error" role="alert">
          Count mismatch: {dbTotal} master products in DB, expected 151. Re-run the importer (it is idempotent).
        </p>
      )}
      {countMatches && (
        <p className="notice" role="status">✔ Database count matches the uploaded catalogue: 151 products.</p>
      )}

      <table>
        <thead><tr><th>Metric</th><th>Count</th></tr></thead>
        <tbody>
          <tr><td>Expected products (upload)</td><td>{manifest.total}</td></tr>
          <tr><td>With Qikink code supplied</td><td>{manifest.withCode}</td></tr>
          <tr><td>Without code (kept null — never invented)</td><td>{manifest.withoutCode}</td></tr>
          <tr><td>Main categories</td><td>{manifest.mainCategories.length}</td></tr>
          <tr><td>Subcategories</td><td>{manifest.subCategoryCount}</td></tr>
          {dbTotal != null && <tr><td>In database (master rows)</td><td>{dbTotal}</td></tr>}
          {dbDrafts != null && <tr><td>Drafts (unpublished)</td><td>{dbDrafts}</td></tr>}
          {dbPublished != null && <tr><td>Published</td><td>{dbPublished}</td></tr>}
        </tbody>
      </table>

      <h2 style={{ marginTop: 40, fontSize: 26 }}>By main category</h2>
      <table>
        <thead><tr><th>Main category</th><th>Products</th></tr></thead>
        <tbody>
          {manifest.mainCategories.map((c) => (
            <tr key={c.slug}><td>{c.name}</td><td>{c.count}</td></tr>
          ))}
        </tbody>
      </table>

      {manifest.warnings.map((w) => (
        <p key={w} className="notice" role="status">{w}</p>
      ))}

      <h2 style={{ marginTop: 40, fontSize: 26 }}>Manifest (first 20 of 151)</h2>
      <table>
        <thead><tr><th>S.No</th><th>Main category</th><th>Subcategory</th><th>Product</th><th>Qikink code</th></tr></thead>
        <tbody>
          {MASTER_CATALOGUE.slice(0, 20).map((p) => (
            <tr key={p.sno}>
              <td>{p.sno}</td><td>{p.mainCategory}</td><td>{p.subCategory}</td><td>{p.name}</td>
              <td>{p.qikinkCode ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted" style={{ marginTop: 12 }}>
        Full export: <code>npm run catalogue:export</code> · Validation report:{' '}
        <code>npm run catalogue:import-master -- --report=imports/report.json</code>
      </p>
    </div>
  );
}
