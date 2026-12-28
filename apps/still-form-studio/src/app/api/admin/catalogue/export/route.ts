import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { isDbConfigured } from '@/lib/catalogue';

const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const inr = (paise: number | null) => (paise == null ? '' : (paise / 100).toFixed(2));

/**
 * Export the live DB catalogue as CSV in the import-compatible format
 * (product_slug,product_name,variant_sku,supplier_sku,size,color,price_inr,
 * compare_at_inr,active) plus status/qikink columns for reference — the
 * importer ignores extra columns. Prices are emitted from stored paise.
 */
export async function GET(req: Request) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const { prisma } = await import('@/lib/prisma');
  const products = await prisma.product.findMany({
    orderBy: { slug: 'asc' },
    include: { variants: { orderBy: { sku: 'asc' } } },
  });

  const lines = ['product_slug,product_name,variant_sku,supplier_sku,size,color,price_inr,compare_at_inr,active,status,qikink_product_code'];
  for (const p of products) {
    if (p.variants.length === 0) {
      lines.push([esc(p.slug), esc(p.name), '', '', '', '', '', '', p.isActive ? '1' : '0', p.status, esc(p.qikinkProductCode ?? '')].join(','));
      continue;
    }
    for (const v of p.variants) {
      lines.push(
        [
          esc(p.slug), esc(p.name), esc(v.sku), esc(v.supplierSku), esc(v.size ?? ''), esc(v.color ?? ''),
          inr(v.pricePaise), inr(v.compareAtPaise), v.isActive ? '1' : '0', p.status, esc(p.qikinkProductCode ?? ''),
        ].join(','),
      );
    }
  }

  await audit(guard.session, 'catalogue.exported', { products: products.length });
  return new NextResponse(lines.join('\n') + '\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="still-form-catalogue.csv"',
    },
  });
}
