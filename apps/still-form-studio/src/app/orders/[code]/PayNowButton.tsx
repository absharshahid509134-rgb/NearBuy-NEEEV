'use client';

/**
 * "Pay now" retry for an unpaid Razorpay order (Phase 6). Asks the server
 * for a fresh/existing provider payment order against the STORED total,
 * opens Razorpay, and lets the server verify the callback. Used when the
 * payment window was closed or the provider call hiccuped at checkout.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { openRazorpayCheckout, type RazorpaySuccessPayload } from '@/lib/razorpay-client';

export function PayNowButton({ code, email, totalLabel }: { code: string; email: string; totalLabel: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function verify(payload: RazorpaySuccessPayload) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/payments/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, email, ...payload }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Payment could not be verified. Please try again.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be verified. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function payNow() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/payments/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, email }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        payment?: { keyId: string; providerOrderId: string; amountPaise: number };
      };
      if (!res.ok || !body.payment) throw new Error(body.error || 'Could not start payment. Please try again in a moment.');
      void openRazorpayCheckout({
        keyId: body.payment.keyId,
        providerOrderId: body.payment.providerOrderId,
        amountPaise: body.payment.amountPaise,
        orderCode: code,
        customer: { email },
        onSuccess: (payload) => void verify(payload),
        onDismiss: () => {
          setBusy(false);
          setError('Payment window closed — nothing was charged. You can try again here whenever you are ready.');
        },
        onError: (message) => {
          setBusy(false);
          setError(message);
        },
      });
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Could not start payment. Please try again.');
    }
  }

  return (
    <div style={{ marginTop: 16 }}>
      <button className="btn" type="button" onClick={() => void payNow()} disabled={busy}>
        {busy ? 'Opening secure payment…' : `Pay now — ${totalLabel}`}
      </button>
      {error && (
        <p className="notice error" role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
    </div>
  );
}
