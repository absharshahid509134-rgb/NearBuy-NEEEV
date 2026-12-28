'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface VariantOption { variantId: string; label: string; priceLabel: string }

function readCart(): { variantId: string; qty: number }[] {
  try {
    const raw = document.cookie.split('; ').find((c) => c.startsWith('sf_cart='))?.slice('sf_cart='.length);
    const parsed = raw ? JSON.parse(decodeURIComponent(raw)) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AddToCartForm({ variants }: { variants: VariantOption[] }) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(variants[0]?.variantId ?? '');
  const [qty, setQty] = useState(1);
  const [done, setDone] = useState(false);

  function add() {
    const cart = readCart();
    const existing = cart.find((l) => l.variantId === variantId);
    if (existing) existing.qty = Math.min(existing.qty + qty, 99);
    else cart.push({ variantId, qty });
    document.cookie = `sf_cart=${encodeURIComponent(JSON.stringify(cart))}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`;
    window.dispatchEvent(new Event('sf-cart-changed'));
    setDone(true);
    router.refresh();
  }

  if (variants.length === 0) return <p className="notice error">No variants available for this piece yet.</p>;
  const selected = variants.find((variant) => variant.variantId === variantId);

  return (
    <form onSubmit={(e) => { e.preventDefault(); add(); }}>
      <span className="field-label" id="variant-label">Select variant</span>
      <div className="variant-pills" role="group" aria-labelledby="variant-label">
        {variants.map((variant) => (
          <button
            key={variant.variantId}
            type="button"
            className="variant-pill"
            aria-pressed={variantId === variant.variantId}
            onClick={() => { setVariantId(variant.variantId); setDone(false); }}
          >
            {variant.label}
          </button>
        ))}
      </div>
      {selected && <p className="muted" style={{ marginTop: 10 }}>{selected.priceLabel}</p>}
      <label style={{ maxWidth: 140 }}>
        Quantity
        <input type="number" min={1} max={99} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(99, Number(e.target.value) || 1)))} />
      </label>
      <p style={{ marginTop: 24 }}>
        <button className="btn" type="submit" disabled={!variantId}>Add to Bag</button>
      </p>
      {done && <p role="status" style={{ marginTop: 12 }}>Added to your bag. <a href="/cart">View bag →</a></p>}
      <p className="muted" style={{ marginTop: 12, fontSize: 14 }}>Printed to order after payment confirmation. Taxes included in MRP.</p>
    </form>
  );
}
