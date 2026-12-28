/**
 * Razorpay adapter (Phase 2, no live keys yet).
 *
 * - Builds the "create order" payload with the INTERNAL order code as receipt.
 * - Verifies checkout signatures and webhook signatures with HMAC-SHA256
 *   using a constant-time comparison.
 * - Fails closed: every network operation throws ProviderNotConfigured until
 *   RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET exist. No payment is ever faked.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export class ProviderNotConfiguredError extends Error {
  constructor(provider: string) {
    super(`${provider} is not configured (missing credentials). See .env.example.`);
    this.name = 'ProviderNotConfiguredError';
  }
}

export interface RazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret?: string;
}

export function razorpayConfigFromEnv(): RazorpayConfig {
  return {
    keyId: process.env.RAZORPAY_KEY_ID ?? '',
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? '',
  };
}

export function assertRazorpayConfigured(cfg: RazorpayConfig): void {
  if (!cfg.keyId || !cfg.keySecret) throw new ProviderNotConfiguredError('Razorpay');
}

export function buildCreateOrderPayload(args: { amountPaise: number; receipt: string; currency?: string }) {
  if (!Number.isInteger(args.amountPaise) || args.amountPaise <= 0) {
    throw new Error(`Razorpay amount must be positive integer paise, got ${args.amountPaise}`);
  }
  return {
    amount: args.amountPaise,
    currency: args.currency ?? 'INR',
    receipt: args.receipt, // our order code — this is the reconciliation key
    payment_capture: 1,
  };
}

/** razorpay_signature = HMAC_SHA256(keySecret, `${orderId}|${paymentId}`) */
export function verifyCheckoutSignature(args: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  keySecret: string;
}): boolean {
  if (!args.keySecret || !args.razorpaySignature) return false;
  const expected = createHmac('sha256', args.keySecret)
    .update(`${args.razorpayOrderId}|${args.razorpayPaymentId}`)
    .digest('hex');
  return safeEqualHex(expected, args.razorpaySignature);
}

/** Webhook: X-Razorpay-Signature = HMAC_SHA256(webhookSecret, rawBody). */
export function verifyWebhookSignature(args: {
  rawBody: string;
  signature: string | null;
  webhookSecret: string;
}): boolean {
  if (!args.webhookSecret || !args.signature) return false;
  const expected = createHmac('sha256', args.webhookSecret).update(args.rawBody).digest('hex');
  return safeEqualHex(expected, args.signature);
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Create a Razorpay order via the Orders API. Throws
 * ProviderNotConfiguredError until keys exist — callers must surface that
 * honestly (orders stay PENDING_PROVIDER / COD-at-launch), never simulate.
 */
export async function createRazorpayOrder(
  cfg: RazorpayConfig,
  args: { amountPaise: number; receipt: string },
): Promise<{ providerOrderId: string }> {
  assertRazorpayConfigured(cfg);
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString('base64')}`,
    },
    body: JSON.stringify(buildCreateOrderPayload(args)),
  });
  if (!res.ok) throw new Error(`Razorpay create-order failed: HTTP ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { id: string };
  return { providerOrderId: data.id };
}
