'use client';

/**
 * Coupon apply/remove (Phase 6). Applying asks the server to validate the
 * code against the live cookie cart (/api/coupons/validate) — the discount
 * shown afterwards is always the server-priced one. The code itself is
 * kept in the sf_coupon cookie so cart and checkout stay in sync; the
 * checkout API re-validates authoritatively before any order uses it.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearCouponCookie, writeCouponCookie } from '@/lib/cart-client';
import { formatINR } from '@/lib/money';

export function CouponForm({ appliedCode, appliedDiscountPaise }: { appliedCode: string | null; appliedDiscountPaise: number }) {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const clean = code.trim().toUpperCase();
    if (!clean) {
      setError('Enter a coupon code.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: clean }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string; discountPaise?: number };
      if (!res.ok) throw new Error(body.error || 'That coupon could not be applied.');
      writeCouponCookie(body.code ?? clean);
      setSuccess(`Coupon applied — you save ${formatINR(body.discountPaise ?? 0)}.`);
      setCode('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That coupon could not be applied. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (appliedCode) {
    return (
      <div className="coupon-applied" role="status">
        <span>
          Coupon <strong>{appliedCode}</strong> applied
          {appliedDiscountPaise > 0 ? ` — saving ${formatINR(appliedDiscountPaise)}` : ''}
        </span>
        <button
          type="button"
          className="btn btn--text"
          onClick={() => {
            clearCouponCookie();
            setSuccess(null);
            router.refresh();
          }}
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <form className="coupon-form" onSubmit={apply}>
      <label htmlFor="cart-coupon">Coupon code</label>
      <div className="coupon-row">
        <input
          id="cart-coupon"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. WELCOME10"
          autoComplete="off"
          disabled={busy}
        />
        <button className="btn btn--outline btn--sm" type="submit" disabled={busy}>
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && (
        <p className="notice error" role="alert" style={{ marginTop: 10 }}>
          {error}
        </p>
      )}
      {success && (
        <p role="status" style={{ marginTop: 10 }}>
          {success}
        </p>
      )}
    </form>
  );
}
