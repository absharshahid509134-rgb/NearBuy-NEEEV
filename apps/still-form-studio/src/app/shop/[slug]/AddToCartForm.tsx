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
    setDone(true);
    router.refresh();
  }

  if (variants.length === 0) return <p className="notice error">No variants available for this product yet.</p>;

  return (
    <form onSubmit={(e) => { e.preventDefault(); add(); }}>
      <label>
        Variant
        <select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
          {variants.map((v) => (
            <option key={v.variantId} value={v.variantId}>{v.label} — {v.priceLabel}</option>
          ))}
        </select>
      </label>
      <label className="qty">
        Quantity
        <input type="number" min={1} max={99} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(99, Number(e.target.value) || 1)))} />
      </label>
      <p><button className="btn" type="submit" disabled={!variantId}>Add to bag</button></p>
      {done && <p role="status">Added. <a href="/cart">View bag →</a></p>}
    </form>
  );
}
