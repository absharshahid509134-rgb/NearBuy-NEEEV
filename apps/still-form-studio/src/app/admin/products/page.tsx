import Link from 'next/link';
import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { ProductQuickActions } from '@/components/admin/ProductQuickActions';
import { isDbConfigured, CATEGORIES } from '@/lib/catalogue';
import { validateMasterCatalogue } from '@/lib/master-catalogue';
import { formatINR } from '@/lib/money';
import { parsePagination, pageCount } from '@/lib/admin-utils';

export const dynamic = 'force-dynamic';

/**
 * Admin product list (Phase 9) over the live catalogue, with search and
 * status/category filters. The Phase 3 master-catalogue manifest summary
 * is kept at the foot of the page so the 151-product import contract stays
 * visible alongside day-to-day product management.
 */
export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; category?: string; page?: string }>;
}) {
  const session = await requireAdminPage();
  const params = await searchParams;
  const manifest = validateMasterCatalogue();

  const page = Math.max(1, Number(params.page ?? '1') || 1);
  const pageSize = 25;
  const q = (params.q ?? '').trim();
  const status = (params.status ?? '').toUpperCase();
  const category = (params.category ?? '').trim();

  let products: {
    id: string; slug: string; name: string; category: string; status: string; isActive: boolean;
    qikinkProductCode: string | null; updatedAt: Date;
    variants: { pricePaise: number | null }[]; _count: { variants: number; images: number };
  }[] = [];
  let total = 0;
  let dbError = false;
  let masterCount: number | null = null;

  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
      const where = {
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' as const } },
                { slug: { contains: q, mode: 'insensitive' as const } },
                { qikinkProductCode: { contains: q, mode: 'insensitive' as const } },
              ],
            }
          : {}),
        ...(status === 'DRAFT' || status === 'PUBLISHED' || status === 'ARCHIVED'
          ? { status: status as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' }
          : {}),
        ...(category ? { category } : {}),
      };
      const pagination = parsePagination(new URLSearchParams({ page: String(page), pageSize: String(pageSize) }));
      [total, products, masterCount] = await Promise.all([
        prisma.product.count({ where }),
        prisma.product.findMany({
          where,
          orderBy: { updatedAt: 'desc' },
          skip: pagination.skip,
          take: pagination.take,
          select: {
            id: true, slug: true, name: true, category: true, status: true, isActive: true,
            qikinkProductCode: true, updatedAt: true,
            variants: { select: { pricePaise: true } },
            _count: { select: { variants: true, images: true } },
          },
        }),
        prisma.product.count({ where: { sourceRow: { not: null } } }),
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
    if (category) qs.set('category', category);
    return `/admin/products?${qs.toString()}`;
  };

  return (
    <AdminShell session={session} active="products" title="Products" intro="Live catalogue from the database. Drafts and archived items never appear on the storefront.">
      {!isDbConfigured() && (
        <p className="notice" role="status">
          Database not configured — import the master catalogue, then products can be managed here. Expected catalogue:
          151 products. Import with: <code>npm run catalogue:import-master -- --apply</code>
        </p>
      )}
      {dbError && <p className="notice error" role="alert">Could not read the database. Check DATABASE_URL and that migrations have run.</p>}

      <div className="admin-toolbar">
        <form className="admin-filter" method="get" action="/admin/products">
          <input name="q" defaultValue={q} placeholder="Search name, slug or Qikink code" aria-label="Search products" />
          <select name="status" defaultValue={status} aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select name="category" defaultValue={category} aria-label="Filter by category">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <button className="btn btn--outline btn--sm" type="submit">Filter</button>
        </form>
        {session.role === 'ADMIN' && (
          <Link className="btn" href="/admin/products/new">+ New product</Link>
        )}
      </div>

      {isDbConfigured() && !dbError && products.length === 0 && (
        <p className="empty-state">No products match. {total === 0 && masterCount === 0 ? 'Import the catalogue or create the first product.' : ''}</p>
      )}

      {products.length > 0 && (
        <>
          <table>
            <thead>
              <tr><th>Product</th><th>Category</th><th>Variants</th><th>From</th><th>Qikink code</th><th>Status</th><th>Updated</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const min = p.variants.reduce<number | null>((m, v) => (v.pricePaise != null && (m == null || v.pricePaise < m) ? v.pricePaise : m), null);
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                      <br />
                      <span className="muted" style={{ fontSize: 13 }}>/{p.slug} · {p._count.images} img</span>
                    </td>
                    <td>{CATEGORIES.find((c) => c.slug === p.category)?.name ?? p.category}</td>
                    <td>{p._count.variants}</td>
                    <td className="price">{min != null ? formatINR(min) : '—'}</td>
                    <td>{p.qikinkProductCode ?? <span className="muted">—</span>}</td>
                    <td>
                      <span className={`status-pill status-pill--${p.status.toLowerCase()}`}>
                        {p.status.replaceAll('_', ' ')}
                        {p.status === 'PUBLISHED' && !p.isActive ? ' (hidden)' : ''}
                      </span>
                    </td>
                    <td>{p.updatedAt.toLocaleDateString('en-IN')}</td>
                    <td>
                      {session.role === 'ADMIN' ? (
                        <ProductQuickActions id={p.id} name={p.name} status={p.status} isActive={p.isActive} />
                      ) : (
                        <span className="muted" style={{ fontSize: 13 }}>Read-only for STAFF</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 12 }}>
            {total} product(s) · Page {page} of {pages}{' '}
            {page > 1 && <Link href={pageHref(page - 1)}>← Prev</Link>}{' '}
            {page < pages && <Link href={pageHref(page + 1)}>Next →</Link>}
          </p>
        </>
      )}

      <section className="admin-manifest" aria-label="Master catalogue manifest">
        <h2 style={{ fontSize: 24 }}>Master catalogue manifest</h2>
        <p className="muted">
          Uploaded catalogue: {manifest.total} products ({manifest.withCode} with Qikink code, {manifest.withoutCode} without — kept
          null, never invented) · {manifest.mainCategories.length} main categories · {manifest.subCategoryCount} subcategories.
          {masterCount != null ? ` In database (master rows): ${masterCount}.` : ''}
        </p>
        {masterCount != null && masterCount !== 151 && (
          <p className="notice error" role="alert">
            Count mismatch: {masterCount} master products in DB, expected 151. Re-run the importer (it is idempotent).
          </p>
        )}
        {manifest.warnings.map((w) => (
          <p key={w} className="notice" role="status">{w}</p>
        ))}
        <p className="muted">
          <Link href="/admin/import-export">Import / export catalogue →</Link>
        </p>
      </section>
    </AdminShell>
  );
}
