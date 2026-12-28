import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCatalogue, categoryBySlug } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';
import { AddToCartForm } from './AddToCartForm';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products, source } = await getCatalogue();
  const product = products.find((p) => p.slug === slug);
  if (!product) notFound();

  const category = categoryBySlug(product.category);
  const first = product.variants[0];
  const monogram = product.name.replace(/^The\s+/i, '').charAt(0).toUpperCase();

  return (
    <div className="wrap pdp">
      <div className="pdp__media" aria-hidden="true">
        <span className="mono">{monogram}</span>
        {product.isSample && <span className="product-card__badge">Sample</span>}
      </div>
      <div>
        <p className="breadcrumbs">
          <Link href="/">Home</Link> · <Link href="/shop">Shop</Link>
          {category && <> · <Link href={`/${category.slug}`}>{category.name}</Link></>}
        </p>
        <span className="eyebrow">{product.isSample ? 'Sample piece' : 'Print on demand'}</span>
        <h1 style={{ marginTop: 10 }}>{product.name}</h1>
        {first && first.unitPricePaise != null ? (
          <p className="pdp__price price">
            {formatINR(first.unitPricePaise)}
            {first.compareAtPaise != null && <s>{formatINR(first.compareAtPaise)}</s>}
          </p>
        ) : (
          <p className="pdp__price muted">Price at launch — this piece is being prepared.</p>
        )}
        {product.description && <p style={{ marginTop: 12, color: 'var(--muted)' }}>{product.description}</p>}
        {source === 'unconfigured' && (
          <p className="notice" role="status">This piece is being prepared. If you can see this page, its catalogue record exists but the live database connection is unavailable.</p>
        )}

        <AddToCartForm
          variants={product.variants.map((variant) => ({
            variantId: variant.variantId,
            label: [variant.size, variant.color].filter(Boolean).join(' · ') || variant.sku,
            priceLabel: variant.unitPricePaise != null
              ? formatINR(variant.unitPricePaise) + (variant.compareAtPaise != null ? ` (was ${formatINR(variant.compareAtPaise)})` : '')
              : 'Price at launch',
          }))}
        />

        <div className="accordion">
          <details>
            <summary>Shipping &amp; timelines</summary>
            <div className="accordion__body">
              Printed to order: please allow 5–7 business days for printing, plus 2–4 business
              days for delivery across India. Free shipping on orders over ₹999.
              See our <Link href="/policies/shipping">Shipping Policy</Link>.
            </div>
          </details>
          <details>
            <summary>Returns &amp; exchanges</summary>
            <div className="accordion__body">
              Because each piece is printed for you, change-of-mind returns are limited — but defects,
              damage or wrong items are always replaced or refunded. See our{' '}
              <Link href="/policies/returns">Return &amp; Refund Policy</Link>.
            </div>
          </details>
          <details>
            <summary>Care</summary>
            <div className="accordion__body">
              Wash garments inside-out in cold water and dry away from direct sun to keep prints
              quiet and colours true. Drinkware and stationery: wipe or rinse gently.
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
