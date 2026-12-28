/**
 * Razorpay payment initiation for a stored order (Phase 6).
 *
 * The order is ALWAYS created + priced by us first (see /api/checkout);
 * this helper only asks Razorpay for a payment order against that stored
 * total and records the provider order id. It fails closed when keys are
 * missing and never fabricates a payment. Secrets stay server-side: the
 * only value returned to the browser is the publishable key id + the
 * Razorpay order id + amount (all safe to expose).
 */
import { createRazorpayOrder, razorpayConfigFromEnv, ProviderNotConfiguredError } from './providers/razorpay';

export interface RazorpayCheckoutDetails {
  keyId: string;
  providerOrderId: string;
  amountPaise: number;
  orderCode: string;
}

interface OrderForPayment {
  code: string;
  totalPaise: number;
  payment: { providerOrderId: string | null } | null;
}

export async function ensureRazorpayCheckoutForOrder(
  order: OrderForPayment & { id: string },
): Promise<RazorpayCheckoutDetails> {
  const cfg = razorpayConfigFromEnv();
  const { prisma } = await import('./prisma');

  let providerOrderId = order.payment?.providerOrderId ?? null;
  if (!providerOrderId) {
    const created = await createRazorpayOrder(cfg, {
      amountPaise: order.totalPaise,
      receipt: order.code,
    });
    providerOrderId = created.providerOrderId;
    await prisma.payment.update({
      where: { orderId: order.id },
      data: { providerOrderId },
    });
  }

  return {
    keyId: cfg.keyId,
    providerOrderId,
    amountPaise: order.totalPaise,
    orderCode: order.code,
  };
}

export { ProviderNotConfiguredError };
