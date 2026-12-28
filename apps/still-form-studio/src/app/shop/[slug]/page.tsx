import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCatalogue } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';
import { AddToCartForm } from './AddToCartForm';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products, source } = await getCatalogue();
  const product = products.find((p) => p.slug === slug);
  if (!product) notFound();

  return (
    <>
      <p><Link href="/shop">← Shop</Link></p>
      <span className="tag">{product.isSample ? 'Sample product' : 'Print on demand'}</span>
      <h1>{product.name}</h1>
      {product.description && <p>{product.description}</p>}
      {source === 'sample' && (
        <p className="notice" role="status">Placeholder product while the catalogue CSV is awaited. Prices/SKUs shown are samples.</p>
      )}
      <AddToCartForm
        variants={product.variants.map((v) => ({
          variantId: v.variantId,
          label: v.label,
          priceLabel: formatINR(v.unitPricePaise) + (v.compareAtPaise != null ? ` (was ${formatINR(v.compareAtPaise)})` : ''),
        }))}
      />
      <p className="muted">Printed to order after payment confirmation. Taxes included in MRP.</p>
    </>
  );
}
