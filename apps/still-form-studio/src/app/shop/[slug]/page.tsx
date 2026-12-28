import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getCatalogue,
  categoryBySlug,
  productMinPrice,
  type CatalogueProduct,
} from '@/lib/catalogue';
import { dimensionsForProduct } from '@/lib/variant-engine';
import { formatINR } from '@/lib/money';
import { ProductCard } from '@/components/ProductCard';
import { RecentlyViewed } from '@/components/RecentlyViewed';
import { ProductPurchasePanel } from './ProductPurchasePanel';

export const dynamic = 'force-dynamic';

function relatedProducts(product: CatalogueProduct, all: CatalogueProduct[], limit = 4): CatalogueProduct[] {
  const others = all.filter((p) => p.slug !== product.slug);
  const sameSub = product.subCategory
    ? others.filter((p) => p.subCategory === product.subCategory)
    : [];
  const sameCat = others.filter((p) => p.category === product.category);
  const byNewest = (a: CatalogueProduct, b: CatalogueProduct) => b.createdAt.getTime() - a.createdAt.getTime();
  const merged = [...sameSub.sort(byNewest), ...sameCat.filter((p) => !sameSub.includes(p)).sort(byNewest)];
  return merged.slice(0, limit);
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { products, source } = await getCatalogue();
  const product = products.find((p) => p.slug === slug);
  if (!product) notFound();

  const category = categoryBySlug(product.category);
  const monogram = product.name.replace(/^The\s+/i, '').charAt(0).toUpperCase();
  const related = relatedProducts(product, products);
  const dims = dimensionsForProduct(product);
  const sizeDim = dims.find((d) => d.key === 'size');

  const specs: [string, string][] = [
    ['Main category', category?.name ?? product.category],
    ...(product.subCategory ? [['Sub-category', product.subCategory] as [string, string]] : []),
    ['Supplier', product.isSample ? 'Still Form Studio (sample)' : 'Qikink'],
    ...(product.qikinkCode ? [['Qikink product code', product.qikinkCode] as [string, string]] : []),
    ...Object.entries(product.attributes).map(([k, v]) => [k, v] as [string, string]),
    ['Variants', `${product.variants.length}`],
  ];

  return (
    <>
      <div className="wrap" style={{ paddingTop: 24 }}>
        <p className="breadcrumbs">
          <Link href="/">Home</Link> · <Link href="/shop">Shop</Link>
          {category && <> · <Link href={`/${category.slug}`}>{category.name}</Link></>} · {product.name}
        </p>
        {source === 'unconfigured' && (
          <p className="notice" role="status">
            This piece is being prepared. If you can see this page, its catalogue record exists but the
            live database connection is unavailable.
          </p>
        )}
        <ProductPurchasePanel product={product} monogram={monogram} />
      </div>

      <section className="wrap section--tight">
        <div className="split" style={{ alignItems: 'start' }}>
          <div>
            <h2 style={{ fontSize: 26 }}>Specifications</h2>
            <table>
              <tbody>
                {specs.map(([key, value]) => (
                  <tr key={key}><th scope="row">{key}</th><td>{value}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="accordion" style={{ marginTop: 0 }}>
            {sizeDim && (
              <details>
                <summary>Size guide</summary>
                <div className="accordion__body">
                  <p>Available sizes: <strong>{sizeDim.values.join(' · ')}</strong>.</p>
                  <p>
                    Our clothing follows standard Indian ready-to-wear sizing and runs true to size.
                    Between sizes? Size up for a relaxed fit. For exact garment measurements
                    (chest/length in cm) for this piece, write to{' '}
                    <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> with the product
                    name — we will share the chart rather than guess.
                  </p>
                </div>
              </details>
            )}
            <details>
              <summary>Shipping information</summary>
              <div className="accordion__body">
                Printed to order: please allow 5–7 business days for printing, plus 2–4 business
                days for delivery across India. Free shipping on orders over ₹999. See our{' '}
                <Link href="/policies/shipping">Shipping Policy</Link>.
              </div>
            </details>
            <details>
              <summary>Return policy</summary>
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
      </section>

      {related.length > 0 && (
        <section className="wrap section--tight">
          <div className="section-head">
            <span className="eyebrow">You may also like</span>
            <h2>Related Products</h2>
          </div>
          <div className="product-grid">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}

      <RecentlyViewed
        currentSlug={product.slug}
        candidates={products.map((p) => {
          const min = productMinPrice(p);
          return { slug: p.slug, name: p.name, priceLabel: min != null ? formatINR(min) : null };
        })}
      />
    </>
  );
}
