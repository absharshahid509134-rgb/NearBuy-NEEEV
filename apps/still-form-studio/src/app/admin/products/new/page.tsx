import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { ProductForm, type ProductCategoryOption } from '@/components/admin/ProductForm';
import { isDbConfigured, CATEGORIES } from '@/lib/catalogue';

export const dynamic = 'force-dynamic';

export default async function NewProductPage() {
  const session = await requireAdminPage('ADMIN');
  let categories: ProductCategoryOption[] = [];
  if (isDbConfigured()) {
    try {
      const { prisma } = await import('@/lib/prisma');
      categories = await prisma.category.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, subcategories: { select: { id: true, name: true }, orderBy: { name: 'asc' } } },
      });
    } catch {
      categories = [];
    }
  }

  return (
    <AdminShell session={session} active="products" title="New product" intro="Start as Draft until prices and variants are real — publishing is one click.">
      {!isDbConfigured() && (
        <p className="notice error" role="alert">Database not configured — products cannot be saved until Postgres is connected.</p>
      )}
      <ProductForm
        initial={{
          name: '', slug: '', description: null, category: 'accessories',
          categoryRefId: null, subcategoryRefId: null, supplierName: 'Qikink',
          qikinkProductCode: null, status: 'DRAFT', isActive: true,
          tags: [], images: [], attributes: {}, variants: [],
        }}
        categories={categories}
        storefrontCategories={CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }))}
      />
    </AdminShell>
  );
}
