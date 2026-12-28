/**
 * Browser helper to open Razorpay Checkout (Phase 6).
 * Loads checkout.js on demand (never in SSR), opens the modal with the
 * SERVER-issued provider order id + our publishable key id, and reports the
 * result back. The success callback is verified server-side in
 * /api/payments/razorpay/verify — nothing here marks an order paid.
 */

export interface RazorpaySuccessPayload {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface OpenRazorpayArgs {
  keyId: string;
  providerOrderId: string;
  amountPaise: number;
  orderCode: string;
  customer?: { name?: string; email?: string; phone?: string };
  onSuccess: (payload: RazorpaySuccessPayload) => void;
  onDismiss: () => void;
  onError?: (message: string) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  scriptPromise ??= new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      scriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

export async function openRazorpayCheckout(args: OpenRazorpayArgs): Promise<void> {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    args.onError?.('Could not load the secure payment window. Check your connection and try again.');
    return;
  }

  const rzp = new window.Razorpay({
    key: args.keyId,
    order_id: args.providerOrderId,
    amount: args.amountPaise,
    currency: 'INR',
    name: 'Still Form Studio',
    description: `Order ${args.orderCode}`,
    prefill: {
      name: args.customer?.name ?? '',
      email: args.customer?.email ?? '',
      contact: args.customer?.phone ?? '',
    },
    theme: { color: '#2b2620' },
    handler: (response: RazorpaySuccessPayload) => args.onSuccess(response),
    modal: { ondismiss: () => args.onDismiss() },
  });
  rzp.on('payment.failed', (resp) => {
    args.onError?.(resp.error?.description || 'Payment failed. Please try again or choose another method.');
  });
  rzp.open();
}
