import Link from 'next/link';
import type { CatalogueProduct } from '@/lib/catalogue';
import { categoryBySlug } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export function ProductCard({ product }: { product: CatalogueProduct }) {
  const first = product.variants[0];
  const category = categoryBySlug(product.category);
  const monogram = product.name.replace(/^The\s+/i, '').charAt(0).toUpperCase();
  return (
    <Link className="product-card" href={`/shop/${product.slug}`}>
      <div className="product-card__media" aria-hidden="true">
        <span className="mono">{monogram}</span>
        {product.isSample && <span className="product-card__badge">Sample</span>}
      </div>
      <div className="product-card__body">
        <p className="product-card__cat">{category?.name ?? product.category}</p>
        <h3 className="product-card__name">{product.name}</h3>
        {first && first.unitPricePaise != null ? (
          <p className="product-card__price price">
            {formatINR(first.unitPricePaise)}
            {first.compareAtPaise != null && <s>{formatINR(first.compareAtPaise)}</s>}
          </p>
        ) : (
          <p className="product-card__price muted">Price at launch</p>
        )}
        <p className="product-card__variants">
          {product.variants.length} variant{product.variants.length === 1 ? '' : 's'} · printed to order
        </p>
      </div>
    </Link>
  );
}
