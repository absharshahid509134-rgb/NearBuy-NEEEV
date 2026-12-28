'use client';

/**
 * Cart line controls (Phase 6): quantity stepper, variant (size/colour/…)
 * switching via the Phase 5 variant engine, and removal. All writes go to
 * the persisted guest-cart cookie; the server reprices on refresh, so a
 * switched variant's price/SKU always comes from the catalogue.
 */
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { removeLine, replaceVariant, setLineQty } from '@/lib/cart-client';
import {
  dimensionsForProduct,
  findVariant,
  isValueAvailable,
  type VariantSelection,
} from '@/lib/variant-engine';
import type { CatalogueProduct, CatalogueVariant } from '@/lib/catalogue';

export interface CartVariantOption {
  variantId: string;
  sku: string;
  supplierSku: string;
  label: string;
  size: string | null;
  color: string | null;
  unitPricePaise: number | null;
  compareAtPaise: number | null;
  availability: CatalogueVariant['availability'];
  inventoryQty: number | null;
  attributes: Record<string, string>;
  imageUrl: string | null;
}

interface CartLineControlsProps {
  productSlug: string;
  productName: string;
  imageUrl: string | null;
  currentVariantId: string;
  qty: number;
  maxQty: number;
  variants: CartVariantOption[];
}

function shimProduct(props: CartLineControlsProps): CatalogueProduct {
  return {
    id: props.currentVariantId,
    slug: props.productSlug,
    name: props.productName,
    description: null,
    isSample: false,
    category: '',
    subCategory: null,
    createdAt: new Date(0),
    salesCount: 0,
    imageUrl: props.imageUrl,
    images: [],
    attributes: {},
    qikinkCode: null,
    variants: props.variants,
  };
}

export function CartLineControls(props: CartLineControlsProps) {
  const router = useRouter();
  const product = useMemo(() => shimProduct(props), [props]);
  const dims = useMemo(() => dimensionsForProduct(product), [product]);
  const current = product.variants.find((v) => v.variantId === props.currentVariantId) ?? null;
  const [qtyDraft, setQtyDraft] = useState<string | null>(null);

  const selection: VariantSelection = useMemo(() => {
    const sel: VariantSelection = {};
    if (!current) return sel;
    for (const dim of dims) {
      const value = dim.key === 'colour' ? current.color : dim.key === 'size' ? current.size : current.attributes[dim.key];
      if (value) sel[dim.key] = value;
    }
    return sel;
  }, [current, dims]);

  function pick(dimKey: string, value: string) {
    const next = findVariant(product, { ...selection, [dimKey]: value }, dims);
    if (!next || next.variantId === props.currentVariantId) return;
    replaceVariant(props.currentVariantId, next.variantId);
    router.refresh();
  }

  function commitQty(raw: string) {
    const n = Number(raw);
    if (!Number.isInteger(n)) return;
    const clamped = Math.min(Math.max(1, n), props.maxQty);
    setQtyDraft(null);
    if (clamped !== props.qty) {
      setLineQty(props.currentVariantId, clamped);
      router.refresh();
    }
  }

  return (
    <div>
      {dims.map((dim) => (
        <div key={dim.key} style={{ marginBottom: 8 }}>
          <span className="cart-variant-label">
            {dim.label}: <strong>{selection[dim.key] ?? '—'}</strong>
          </span>
          <span className="variant-pills variant-pills--sm" role="group" aria-label={`${dim.label} for ${props.productName}`}>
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
          </span>
        </div>
      ))}

      <div className="cart-qty">
        <span className="cart-variant-label">Qty</span>
        <span className="qty-stepper">
          <button
            type="button"
            aria-label="Decrease quantity"
            disabled={props.qty <= 1}
            onClick={() => commitQty(String(props.qty - 1))}
          >
            −
          </button>
          <input
            type="number"
            min={1}
            max={props.maxQty}
            inputMode="numeric"
            aria-label={`Quantity for ${props.productName}`}
            value={qtyDraft ?? props.qty}
            onChange={(e) => setQtyDraft(e.target.value)}
            onBlur={(e) => commitQty(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitQty((e.target as HTMLInputElement).value);
            }}
          />
          <button
            type="button"
            aria-label="Increase quantity"
            disabled={props.qty >= props.maxQty}
            onClick={() => commitQty(String(props.qty + 1))}
          >
            +
          </button>
        </span>
        {props.maxQty < 99 && <span className="muted" style={{ fontSize: 12 }}>Max {props.maxQty} available</span>}
      </div>
    </div>
  );
}

export function CartRemoveButton({ variantId, label }: { variantId: string; label: string }) {
  const router = useRouter();
  return (
    <button
      className="btn btn--text cart-remove"
      type="button"
      aria-label={`Remove ${label} from bag`}
      onClick={() => {
        removeLine(variantId);
        router.refresh();
      }}
    >
      Remove
    </button>
  );
}
