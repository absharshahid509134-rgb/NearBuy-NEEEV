/**
 * Qikink print-on-demand adapter (Phase 2, no account/docs yet).
 *
 * The exact Qikink REST endpoints/auth must be confirmed against their
 * current API docs once credentials exist — that contract is NOT guessed
 * here. What IS fixed now (and unit-tested):
 *  - the internal payload shape built from an order, keyed by supplierSku;
 *  - fail-closed behaviour while credentials are absent;
 *  - webhook HMAC verification helper (secret-gated).
 * `submitPodOrder` throws ProviderNotConfiguredError until configured.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { ProviderNotConfiguredError } from './razorpay';

export interface QikinkConfig {
  apiKey: string;
  apiSecret: string;
  baseUrl: string;
  webhookSecret: string;
}

export function qikinkConfigFromEnv(): QikinkConfig {
  return {
    apiKey: process.env.QIKINK_API_KEY ?? '',
    apiSecret: process.env.QIKINK_API_SECRET ?? '',
    baseUrl: process.env.QIKINK_BASE_URL ?? 'https://api.qikink.com',
    webhookSecret: process.env.QIKINK_WEBHOOK_SECRET ?? '',
  };
}

export function assertQikinkConfigured(cfg: QikinkConfig): void {
  if (!cfg.apiKey || !cfg.apiSecret) throw new ProviderNotConfiguredError('Qikink');
}

export interface PodOrderItemInput {
  supplierSku: string;
  qty: number;
  designFileUrl?: string | null;
}

export interface PodOrderInput {
  orderCode: string;
  items: PodOrderItemInput[];
  shipping: {
    name: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    pincode: string;
  };
}

/**
 * Build the POD submission payload from a paid order.
 * Every line MUST carry the preserved supplierSku — without it the print
 * partner cannot fulfil the item, so we refuse rather than guess.
 */
export function buildPodOrderPayload(order: PodOrderInput) {
  if (!order.orderCode) throw new Error('orderCode is required');
  if (order.items.length === 0) throw new Error('POD order must contain at least one item');
  for (const item of order.items) {
    if (!item.supplierSku?.trim()) {
      throw new Error('Every POD item requires a supplierSku (preserved from catalogue import)');
    }
    if (!Number.isInteger(item.qty) || item.qty < 1) {
      throw new Error(`Invalid qty for ${item.supplierSku}: ${item.qty}`);
    }
  }
  return {
    merchantOrderId: order.orderCode, // reconciliation key back to our Order
    items: order.items.map((i) => ({
      supplierSku: i.supplierSku,
      qty: i.qty,
      designFileUrl: i.designFileUrl ?? null,
    })),
    shipping: order.shipping,
  };
}

export function verifyQikinkWebhookSignature(args: {
  rawBody: string;
  signature: string | null;
  secret: string;
}): boolean {
  if (!args.secret || !args.signature) return false;
  const expected = createHmac('sha256', args.secret).update(args.rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(args.signature, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Submit a print order to Qikink. Endpoint path/auth below are PLACEHOLDERS
 * to be reconciled with Qikink's published API once docs/credentials exist;
 * the function fails closed before any network call while unconfigured.
 */
export async function submitPodOrder(cfg: QikinkConfig, order: PodOrderInput): Promise<{ providerOrderId: string }> {
  assertQikinkConfigured(cfg);
  const payload = buildPodOrderPayload(order);
  const res = await fetch(`${cfg.baseUrl.replace(/\/$/, '')}/v1/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Qikink submit failed: HTTP ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { id?: string; order_id?: string };
  const providerOrderId = data.id ?? data.order_id;
  if (!providerOrderId) throw new Error('Qikink response carried no order id');
  return { providerOrderId };
}
