'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatINR } from '@/lib/money';
import {
  defaultSelection,
  dimensionsForProduct,
  findVariant,
  isValueAvailable,
  isVariantPurchasable,
  maxQuantity,
  type VariantSelection,
} from '@/lib/variant-engine';
import type { CatalogueImage, CatalogueProduct } from '@/lib/catalogue';

interface PanelProps {
  product: CatalogueProduct;
  monogram: string;
}

function readCart(): { variantId: string; qty: number }[] {
  try {
    const raw = document.cookie.split('; ').find((c) => c.startsWith('sf_cart='))?.slice('sf_cart='.length);
    const parsed = raw ? JSON.parse(decodeURIComponent(raw)) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCart(cart: { variantId: string; qty: number }[]) {
  document.cookie = `sf_cart=${encodeURIComponent(JSON.stringify(cart))}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`;
  window.dispatchEvent(new Event('sf-cart-changed'));
}

export function ProductPurchasePanel({ product, monogram }: PanelProps) {
  const router = useRouter();
  const dims = useMemo(() => dimensionsForProduct(product), [product]);
  const [selection, setSelection] = useState<VariantSelection>(() => defaultSelection(product, dims));
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  const selectedVariant = useMemo(
    () => findVariant(product, selection, dims),
    [product, selection, dims],
  );
  const purchasable = selectedVariant != null && isVariantPurchasable(selectedVariant);
  const maxQty = maxQuantity(selectedVariant);

  const gallery: CatalogueImage[] = product.images.length > 0
    ? product.images
    : product.imageUrl
      ? [{ url: product.imageUrl, altText: product.name, variantId: null }]
      : [];

  // Variant image follows the selected variant (when the variant has one).
  useEffect(() => {
    if (selectedVariant?.imageUrl) {
      const idx = gallery.findIndex((g) => g.url === selectedVariant.imageUrl);
      if (idx >= 0) setActiveImage(idx);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVariant?.variantId]);

  function pick(dimKey: string, value: string) {
    setSelection((prev) => ({ ...prev, [dimKey]: value }));
    setAdded(false);
    setQty(1);
  }

  function addToBag(): boolean {
    if (!selectedVariant || !purchasable) return false;
    const cart = readCart();
    const existing = cart.find((l) => l.variantId === selectedVariant.variantId);
    if (existing) existing.qty = Math.min(existing.qty + qty, 99);
    else cart.push({ variantId: selectedVariant.variantId, qty });
    writeCart(cart);
    return true;
  }

  function onAdd() {
    if (addToBag()) {
      setAdded(true);
      router.refresh();
    }
  }

  function onBuyNow() {
    if (addToBag()) router.push('/checkout');
  }

  const priceLabel = !selectedVariant
    ? 'Select a combination'
    : selectedVariant.unitPricePaise == null
      ? 'Price at launch'
      : formatINR(selectedVariant.unitPricePaise);
  const compareLabel =
    selectedVariant?.unitPricePaise != null && selectedVariant.compareAtPaise != null && selectedVariant.compareAtPaise > selectedVariant.unitPricePaise
      ? formatINR(selectedVariant.compareAtPaise)
      : null;

  const blockedReason = !selectedVariant
    ? 'That combination is not made — please choose another.'
    : selectedVariant.unitPricePaise == null
      ? 'Pricing is being finalised for this piece.'
      : selectedVariant.availability === 'OUT_OF_STOCK' || selectedVariant.inventoryQty === 0
        ? 'This variant is currently unavailable.'
        : null;

  const active = gallery[activeImage];

  return (
    <div className="pdp__grid">
      <div className="pdp__gallery">
        <div className="pdp__media pdp__media--stage" aria-hidden={active ? undefined : true}>
          {active ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={active.url} alt={active.altText ?? product.name} />
          ) : (
            <span className="mono">{monogram}</span>
          )}
          {product.isSample && <span className="product-card__badge product-card__badge--sample">Sample</span>}
        </div>
        {gallery.length > 1 && (
          <div className="pdp__thumbs" role="group" aria-label="Product images">
            {gallery.map((image, idx) => (
              <button
                key={`${image.url}-${idx}`}
                type="button"
                className="pdp__thumb"
                aria-pressed={idx === activeImage}
                aria-label={`Image ${idx + 1}`}
                onClick={() => setActiveImage(idx)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pdp__info">
        <span className="eyebrow">{product.isSample ? 'Sample piece' : 'Print on demand'}</span>
        <h1 style={{ marginTop: 10 }}>{product.name}</h1>
        <p className="pdp__price price" aria-live="polite">
          {priceLabel}
          {compareLabel && <s>{compareLabel}</s>}
        </p>
        {selectedVariant && (
          <p className="muted" style={{ fontSize: 13 }}>
            {selectedVariant.label}
            {selectedVariant.sku ? ` · SKU ${selectedVariant.sku}` : ''}
          </p>
        )}
        {product.description && <p style={{ marginTop: 12, color: 'var(--muted)' }}>{product.description}</p>}

        <form onSubmit={(e) => { e.preventDefault(); onAdd(); }}>
          {dims.map((dim) => (
            <div key={dim.key}>
              <span className="field-label" id={`dim-${dim.key}`}>
                {dim.label}
                {selection[dim.key] ? <span className="muted" style={{ textTransform: 'none', letterSpacing: 0 }}> — {selection[dim.key]}</span> : null}
              </span>
              <div className="variant-pills" role="group" aria-labelledby={`dim-${dim.key}`}>
                {dim.values.map((value) => {
                  const available = isValueAvailable(product, selection, dim.key, value, dims);
                  const isSelected = selection[dim.key] === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      className="variant-pill"
                      aria-pressed={isSelected}
                      disabled={!available && !isSelected}
                      onClick={() => pick(dim.key, value)}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {product.variants.length === 0 && (
            <p className="notice" role="status">Variants for this piece are being prepared.</p>
          )}

          <label style={{ maxWidth: 140 }}>
            Quantity
            <input
              type="number" min={1} max={maxQty} value={qty} disabled={blockedReason != null}
              onChange={(e) => setQty(Math.max(1, Math.min(maxQty, Number(e.target.value) || 1)))}
            />
          </label>

          {blockedReason && <p className="notice error" role="alert">{blockedReason}</p>}
          {added && <p role="status" style={{ marginTop: 12 }}>Added to your bag. <a href="/cart">View bag →</a></p>}

          <div className="pdp__actions">
            <button className="btn" type="submit" disabled={blockedReason != null}>Add to Bag</button>
            <button className="btn btn--outline" type="button" disabled={blockedReason != null} onClick={onBuyNow}>Buy Now</button>
          </div>
          <p className="muted" style={{ marginTop: 12, fontSize: 14 }}>
            Printed to order after payment confirmation. Taxes included in MRP.
          </p>
        </form>
      </div>
    </div>
  );
}
