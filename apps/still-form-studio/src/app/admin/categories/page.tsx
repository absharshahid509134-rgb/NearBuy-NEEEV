import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { CategoryForms } from '@/components/admin/CategoryForms';
import { isDbConfigured } from '@/lib/catalogue';

export const dynamic = 'force-dynamic';

export default async function AdminCategoriesPage() {
  const session = await requireAdminPage();
  let categories: {
    id: string; name: string; slug: string; description: string | null; isActive: boolean;
    subcategories: { id: string; name: string; slug: string; _count: { products: number } }[];
    _count: { products: number };
  }[] = [];
  let dbError = false;

  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
      categories = await prisma.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          subcategories: { orderBy: { name: 'asc' }, include: { _count: { select: { products: true } } } },
          _count: { select: { products: true } },
        },
      });
    } catch {
      dbError = true;
    }
  }

  return (
    <AdminShell session={session} active="categories" title="Categories" intro="Main categories and subcategories. Names are kept verbatim; slugs are derived automatically.">
      {!isDbConfigured() && (
        <p className="notice" role="status">Database not configured — categories appear here once Postgres is connected and migrations have run.</p>
      )}
      {dbError && <p className="notice error" role="alert">Could not read the database. Check DATABASE_URL and migrations.</p>}

      {isDbConfigured() && !dbError && (
        <>
          {session.role === 'ADMIN' ? (
            <CategoryForms
              categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, isActive: c.isActive, productCount: c._count.products }))}
            />
          ) : (
            <p className="notice" role="status">STAFF role can view categories; creating or changing them needs ADMIN.</p>
          )}

          <h2 style={{ fontSize: 24, marginTop: 32 }}>Subcategories by main category</h2>
          {categories.length === 0 && <p className="muted" style={{ marginTop: 12 }}>No categories yet.</p>}
          {categories.map((c) => (
            <section key={c.id} style={{ marginTop: 20 }}>
              <h3 style={{ fontSize: 18 }}>{c.name} <span className="muted">({c._count.products} products)</span></h3>
              {c.subcategories.length === 0 ? (
                <p className="muted">No subcategories.</p>
              ) : (
                <table>
                  <thead><tr><th>Subcategory</th><th>Slug</th><th>Products</th></tr></thead>
                  <tbody>
                    {c.subcategories.map((s) => (
                      <tr key={s.id}>
                        <td>{s.name}</td>
                        <td><code>{s.slug}</code></td>
                        <td>{s._count.products}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ))}
        </>
      )}
    </AdminShell>
  );
}
