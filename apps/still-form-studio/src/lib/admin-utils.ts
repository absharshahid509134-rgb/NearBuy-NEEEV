/**
 * Pure admin helpers (Phase 9) — order status transitions, IST date bounds
 * for dashboard stats, pagination parsing and same-origin checks.
 * Everything here is side-effect free and unit-tested; DB access lives in
 * the route handlers / server pages that consume these rules.
 */

export const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PAID',
  'POD_SUBMITTED',
  'POD_IN_PRODUCTION',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUND_PENDING',
  'REFUNDED',
] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['PENDING_PROVIDER', 'AUTHORIZED', 'PAID', 'FAILED', 'REFUNDED'] as const;
export const POD_STATUSES = ['NOT_SUBMITTED', 'SUBMITTED', 'IN_PRODUCTION', 'SHIPPED', 'DELIVERED', 'REJECTED', 'FAILED'] as const;
export const PRODUCT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export const AVAILABILITY_STATUSES = ['UNKNOWN', 'IN_STOCK', 'OUT_OF_STOCK', 'PREORDER'] as const;

/**
 * Allowed admin-driven order status transitions.
 * Money-moving transitions are deliberately constrained:
 *  - an admin cannot mark a Razorpay order PAID (only signature-verified
 *    callbacks can — see /api/payments/razorpay/verify);
 *  - a paid order being cancelled goes to REFUND_PENDING first;
 *  - COD orders may progress through fulfilment while unpaid, and are
 *    marked collected (PAID) only on DELIVERED.
 */
const TRANSITIONS: Record<OrderStatusValue, OrderStatusValue[]> = {
  PENDING_PAYMENT: ['CANCELLED'], // COD may additionally start fulfilment (see below)
  PAID: ['POD_SUBMITTED', 'REFUND_PENDING'],
  POD_SUBMITTED: ['POD_IN_PRODUCTION', 'SHIPPED', 'REFUND_PENDING'],
  POD_IN_PRODUCTION: ['SHIPPED', 'REFUND_PENDING'],
  SHIPPED: ['DELIVERED', 'REFUND_PENDING'],
  DELIVERED: ['REFUND_PENDING'],
  REFUND_PENDING: ['REFUNDED', 'CANCELLED'],
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransitionOrder(
  from: string,
  to: string,
  opts: { paymentMethod?: string | null } = {},
): boolean {
  if (from === to) return true;
  // COD fulfilment may start before payment is collected at the door.
  if (opts.paymentMethod === 'COD' && from === 'PENDING_PAYMENT' && to === 'POD_SUBMITTED') return true;
  const allowed = TRANSITIONS[from as OrderStatusValue];
  if (!allowed || !allowed.includes(to as OrderStatusValue)) return false;
  // Unpaid (non-COD) orders have nothing to refund.
  if (to === 'REFUND_PENDING' && from === 'PENDING_PAYMENT') return false;
  return true;
}

/** Next statuses an admin may pick from `from` (for UI dropdowns). */
export function nextOrderStatuses(from: string, paymentMethod?: string | null): OrderStatusValue[] {
  return ORDER_STATUSES.filter((s) => s !== from && canTransitionOrder(from, s, { paymentMethod }));
}

// ── IST (Asia/Kolkata, UTC+5:30, no DST) day/month bounds ──────────────────

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** [start, end) UTC instants bounding the IST calendar day containing `now`. */
export function istDayRange(now: Date = new Date()): { start: Date; end: Date } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const startUtc = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MS;
  return { start: new Date(startUtc), end: new Date(startUtc + 24 * 60 * 60 * 1000) };
}

/** [start, end) UTC instants bounding the IST calendar month containing `now`. */
export function istMonthRange(now: Date = new Date()): { start: Date; end: Date } {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const startUtc = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - IST_OFFSET_MS;
  const endUtc = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1) - IST_OFFSET_MS;
  return { start: new Date(startUtc), end: new Date(endUtc) };
}

// ── Pagination ──────────────────────────────────────────────────────────────

export interface Pagination {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

export function parsePagination(
  params: { get(name: string): string | null },
  opts: { defaultPageSize?: number; maxPageSize?: number } = {},
): Pagination {
  const defaultPageSize = opts.defaultPageSize ?? 25;
  const maxPageSize = opts.maxPageSize ?? 100;
  const pageRaw = Number(params.get('page') ?? '1');
  const sizeRaw = Number(params.get('pageSize') ?? String(defaultPageSize));
  const page = Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1;
  const pageSize = Number.isInteger(sizeRaw) && sizeRaw >= 1 ? Math.min(sizeRaw, maxPageSize) : defaultPageSize;
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
}

// ── Same-origin check for mutating admin APIs (CSRF defence in depth) ──────

export interface HeaderLike {
  get(name: string): string | null;
}

/**
 * True when the request has no Origin (non-browser client), or its Origin
 * host equals the Host header. Browser cross-site form/fetch posts carry an
 * Origin, so a mismatch is rejected even though the session cookie is
 * SameSite=Lax. (Login CSRF gets the same treatment.)
 */
export function isSameOriginRequest(headers: HeaderLike): boolean {
  const origin = headers.get('origin');
  if (!origin) return true;
  const host = headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Best client IP guess for rate-limit keys (first forwarded hop). Never log raw. */
export function clientIpFromHeaders(headers: HeaderLike): string {
  const forwarded = headers.get('x-forwarded-for') ?? '';
  const first = forwarded.split(',')[0]?.trim();
  if (first) return first;
  return headers.get('x-real-ip')?.trim() || 'unknown';
}
