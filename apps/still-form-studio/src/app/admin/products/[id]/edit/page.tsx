import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { ProductForm, type ProductCategoryOption, type ProductFormInitial } from '@/components/admin/ProductForm';
import { isDbConfigured, CATEGORIES } from '@/lib/catalogue';

export const dynamic = 'force-dynamic';

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage('ADMIN');
  const { id } = await params;

  if (!isDbConfigured()) {
    return (
      <AdminShell session={session} active="products" title="Edit product">
        <p className="notice error" role="alert">Database not configured — products cannot be loaded until Postgres is connected.</p>
      </AdminShell>
    );
  }

  const { prisma } = await import('@/lib/prisma');
  const [product, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        variants: {
          include: {
            attributes: true,
            images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
            _count: { select: { orderItems: true } },
          },
          orderBy: { sku: 'asc' },
        },
        images: { where: { variantId: null }, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        attributes: { where: { variantId: null } },
      },
    }),
    prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, subcategories: { select: { id: true, name: true }, orderBy: { name: 'asc' } } },
    }),
  ]);
  if (!product) notFound();

  const initial: ProductFormInitial = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    category: product.category,
    categoryRefId: product.categoryRefId,
    subcategoryRefId: product.subcategoryRefId,
    supplierName: product.supplierName,
    qikinkProductCode: product.qikinkProductCode,
    status: product.status,
    isActive: product.isActive,
    tags: product.tags,
    images: product.images.map((i) => i.url),
    attributes: Object.fromEntries(product.attributes.map((a) => [a.key, a.value])),
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      supplierSku: v.supplierSku,
      size: v.size,
      color: v.color,
      pricePaise: v.pricePaise,
      compareAtPaise: v.compareAtPaise,
      inventoryQty: v.inventoryQty,
      availability: v.availability,
      isActive: v.isActive,
      attributes: Object.fromEntries(v.attributes.map((a) => [a.key, a.value])),
      imageUrl: v.images[0]?.url ?? null,
      orderItemCount: v._count.orderItems,
    })),
  };

  return (
    <AdminShell session={session} active="products" title={`Edit — ${product.name}`} intro={`/${product.slug} · ${product.variants.length} variant(s)`}>
      <ProductForm
        initial={initial}
        categories={categories as ProductCategoryOption[]}
        storefrontCategories={CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }))}
      />
    </AdminShell>
  );
}
