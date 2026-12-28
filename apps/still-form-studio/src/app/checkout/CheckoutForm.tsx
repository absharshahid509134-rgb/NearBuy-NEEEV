'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function CheckoutForm({ disabled, idempotencyKey }: { disabled: boolean; idempotencyKey: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(data),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Checkout failed (${res.status})`);
      document.cookie = 'sf_cart=; Path=/; Max-Age=0; SameSite=Lax';
      router.push(`/orders/${encodeURIComponent(body.code)}?email=${encodeURIComponent(body.email)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const field = (name: string, label: string, opts?: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label key={name}>
      {label}
      <input name={name} required disabled={disabled} {...opts} />
    </label>
  );

  return (
    <form onSubmit={onSubmit}>
      {field('name', 'Full name', { autoComplete: 'name' })}
      {field('email', 'Email', { type: 'email', autoComplete: 'email' })}
      {field('phone', 'Phone (10-digit Indian mobile)', { type: 'tel', autoComplete: 'tel', pattern: '[0-9]{10}', inputMode: 'numeric' })}
      {field('addressLine1', 'Address line 1', { autoComplete: 'address-line1' })}
      {field('addressLine2', 'Address line 2 (optional)', { autoComplete: 'address-line2' })}
      {field('city', 'City', { autoComplete: 'address-level2' })}
      {field('state', 'State', { autoComplete: 'address-level1' })}
      {field('pincode', 'Pincode', { autoComplete: 'postal-code', pattern: '[0-9]{6}', inputMode: 'numeric', maxLength: 6 })}
      <label>
        Coupon code (optional)
        <input name="couponCode" disabled={disabled} placeholder="e.g. WELCOME10" />
      </label>
      {error && <p className="notice error" role="alert">{error}</p>}
      <p>
        <button className="btn" type="submit" disabled={disabled || busy}>
          {busy ? 'Placing order…' : 'Place order'}
        </button>
      </p>
      <p className="muted">Your order is printed on demand after payment confirmation.</p>
    </form>
  );
}
