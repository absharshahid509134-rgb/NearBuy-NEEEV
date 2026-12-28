'use client';

import { useRouter } from 'next/navigation';

type CartLine = { variantId: string; qty: number };

function readCart(): CartLine[] {
  try {
    const raw = document.cookie.split('; ').find((c) => c.startsWith('sf_cart='))?.slice('sf_cart='.length);
    const parsed = raw ? JSON.parse(decodeURIComponent(raw)) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCart(cart: CartLine[]) {
  document.cookie = `sf_cart=${encodeURIComponent(JSON.stringify(cart))}; Path=/; Max-Age=${60 * 60 * 24 * 30}; SameSite=Lax`;
  window.dispatchEvent(new Event('sf-cart-changed'));
}

export function CartControls({ variantId, qty, removeOnly = false }: { variantId: string; qty: number; removeOnly?: boolean }) {
  const router = useRouter();

  function update(nextQty: number) {
    const cart = readCart().filter((l) => l.variantId !== variantId);
    if (nextQty > 0) cart.push({ variantId, qty: Math.min(nextQty, 99) });
    writeCart(cart);
    router.refresh();
  }

  if (removeOnly) {
    return <button className="btn secondary" type="button" onClick={() => update(0)}>Remove</button>;
  }
  return (
    <span className="row">
      <button className="btn btn--outline btn--sm" type="button" aria-label="Decrease quantity" onClick={() => update(qty - 1)}>−</button>
      <strong>{qty}</strong>
      <button className="btn btn--outline btn--sm" type="button" aria-label="Increase quantity" onClick={() => update(qty + 1)}>+</button>
    </span>
  );
}
