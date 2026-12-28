import Link from 'next/link';
import type { CatalogueProduct } from '@/lib/catalogue';
import {
  categoryBySlug,
  isNewArrival,
  productColours,
  productDiscountPercent,
  productMinPrice,
} from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

const SWATCH_HEX: Record<string, string> = {
  ivory: '#f1ead9', white: '#ffffff', sand: '#d9c9a8', natural: '#e3d5b8',
  oat: '#e6dcc4', grey: '#9a968e', charcoal: '#3a3733', black: '#171512',
  cream: '#f3ead6', beige: '#e0d3b8',
};

export function swatchColor(colour: string): string {
  return SWATCH_HEX[colour.trim().toLowerCase()] ?? '#d8cfbc';
}

export function ProductCard({ product }: { product: CatalogueProduct }) {
  const minPrice = productMinPrice(product);
  const category = categoryBySlug(product.category);
  const discount = productDiscountPercent(product);
  const isNew = isNewArrival(product);
  const colours = productColours(product);
  const monogram = product.name.replace(/^The\s+/i, '').charAt(0).toUpperCase();
  const firstPriced = product.variants.find((variant) => variant.unitPricePaise != null);
  const compareAt = firstPriced?.unitPricePaise != null ? firstPriced.compareAtPaise : null;

  const badges: string[] = [];
  if (isNew) badges.push('New');
  if (discount != null) badges.push(`−${discount}%`);

  return (
    <article className="product-card">
      <div className="product-card__media">
        <Link href={`/shop/${product.slug}`} aria-label={`${product.name} — view details`}>
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt={product.name} loading="lazy" />
          ) : (
            <span className="mono" aria-hidden="true">{monogram}</span>
          )}
        </Link>
        {badges.length > 0 && (
          <span className="product-card__badges">
            {badges.map((badge) => (
              <span key={badge} className="product-card__badge">{badge}</span>
            ))}
          </span>
        )}
        {product.isSample && <span className="product-card__badge product-card__badge--sample">Sample</span>}
        <Link className="product-card__quickview" href={`/shop/${product.slug}`}>Quick view</Link>
      </div>
      <div className="product-card__body">
        <p className="product-card__cat">{category?.name ?? product.category}</p>
        <h3 className="product-card__name">
          <Link href={`/shop/${product.slug}`}>{product.name}</Link>
        </h3>
        {minPrice != null ? (
          <p className="product-card__price price">
            {formatINR(minPrice)}
            {compareAt != null && compareAt > minPrice && <s>{formatINR(compareAt)}</s>}
          </p>
        ) : (
          <p className="product-card__price muted">Price at launch</p>
        )}
        {colours.length > 0 && (
          <p className="product-card__swatches" aria-label={`Colours: ${colours.join(', ')}`}>
            {colours.slice(0, 5).map((colour) => (
              <span key={colour} className="swatch" style={{ background: swatchColor(colour) }} title={colour} />
            ))}
            <span className="muted">{colours.join(' · ')}</span>
          </p>
        )}
        <p className="product-card__variants">
          {product.variants.length} variant{product.variants.length === 1 ? '' : 's'} · printed to order
        </p>
      </div>
    </article>
  );
}
