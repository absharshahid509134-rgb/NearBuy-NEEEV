/**
 * Cart pricing — pure functions, server is the only pricing authority.
 * The browser may hold variant ids + quantities (cookie cart); prices,
 * discounts, shipping, GST and totals are ALWAYS recomputed here from
 * catalogue data. A tampered client price is ignored because none is ever
 * sent or read.
 *
 * Phase 6: shipping fee / free-shipping threshold / GST / COD fee come from
 * StoreConfig (env-configurable, see store-config.ts). Defaults reproduce
 * the Phase 1–5 behaviour exactly (₹79 fee, free ≥ ₹999, GST 0%).
 */
import { assertPaise, formatINR } from './money';
import { DEFAULT_STORE_CONFIG, type StoreConfig } from './store-config';

export const CART_COOKIE = 'sf_cart';
export const COUPON_COOKIE = 'sf_coupon';

/** Backwards-compatible named defaults (also exported for older callers/tests). */
export const FREE_SHIPPING_THRESHOLD_PAISE = DEFAULT_STORE_CONFIG.freeShippingThresholdPaise;
export const SHIPPING_FEE_PAISE = DEFAULT_STORE_CONFIG.shippingFeePaise;

export interface PricedVariant {
  variantId: string;
  supplierSku: string;
  label: string; // "Product — Size · Colour"
  unitPricePaise: number;
  // Phase 6 display/validation extras (optional so hand-built test indexes stay valid):
  sku?: string;
  productSlug?: string;
  productName?: string;
  size?: string | null;
  color?: string | null;
  attributes?: Record<string, string>;
  imageUrl?: string | null;
  availability?: 'UNKNOWN' | 'IN_STOCK' | 'OUT_OF_STOCK' | 'PREORDER';
  inventoryQty?: number | null;
}

export interface CartLineInput {
  variantId: string;
  qty: number;
}

export interface PricedLine extends PricedVariant {
  qty: number; // effective qty after inventory capping
  requestedQty: number;
  capped: boolean;
  lineTotalPaise: number;
}

export interface CouponLike {
  code: string;
  kind: 'PERCENT' | 'FLAT';
  value: number; // percent 1..90, or flat paise
  minBasketPaise: number;
  maxDiscountPaise?: number | null;
  expiresAt?: Date | null;
  isActive: boolean;
  maxUses?: number | null;
  usedCount?: number;
}

export interface PriceCartOptions {
  config?: StoreConfig;
  paymentMethod?: 'RAZORPAY' | 'COD';
}

export interface QuantityAdjustment {
  variantId: string;
  requestedQty: number;
  appliedQty: number;
}

export function priceCart(
  lines: CartLineInput[],
  catalogueByVariantId: Map<string, PricedVariant>,
  coupon?: CouponLike | null,
  now: Date = new Date(),
  options: PriceCartOptions = {},
): {
  lines: PricedLine[];
  droppedVariantIds: string[];
  unavailableVariantIds: string[];
  quantityAdjustments: QuantityAdjustment[];
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  /** GST amount: added on top when prices exclude tax; the included portion when inclusive. */
  taxPaise: number;
  codFeePaise: number;
  totalPaise: number;
  freeShipping: boolean;
  amountToFreeShippingPaise: number;
  couponError?: string;
} {
  const config = options.config ?? DEFAULT_STORE_CONFIG;
  const priced: PricedLine[] = [];
  const dropped: string[] = [];
  const unavailable: string[] = [];
  const adjustments: QuantityAdjustment[] = [];

  for (const line of lines) {
    if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > 99) {
      throw new Error(`Invalid quantity for variant ${line.variantId}: ${line.qty}`);
    }
    const variant = catalogueByVariantId.get(line.variantId);
    if (!variant) {
      dropped.push(line.variantId);
      continue;
    }
    // Availability is validated server-side: out-of-stock / zero-inventory
    // variants can never be priced into an order.
    if (variant.availability === 'OUT_OF_STOCK' || variant.inventoryQty === 0) {
      unavailable.push(line.variantId);
      continue;
    }
    assertPaise(variant.unitPricePaise, 'unitPricePaise');

    let qty = line.qty;
    let capped = false;
    if (variant.inventoryQty != null && variant.inventoryQty > 0 && qty > variant.inventoryQty) {
      qty = variant.inventoryQty;
      capped = true;
      adjustments.push({ variantId: line.variantId, requestedQty: line.qty, appliedQty: qty });
    }

    priced.push({
      ...variant,
      qty,
      requestedQty: line.qty,
      capped,
      lineTotalPaise: variant.unitPricePaise * qty,
    });
  }

  const subtotalPaise = priced.reduce((sum, l) => sum + l.lineTotalPaise, 0);

  let discountPaise = 0;
  let couponError: string | undefined;
  if (coupon) {
    if (!coupon.isActive) couponError = 'This coupon is no longer active.';
    else if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) couponError = 'This coupon has expired.';
    else if (coupon.maxUses != null && (coupon.usedCount ?? 0) >= coupon.maxUses) couponError = 'This coupon has reached its limit.';
    else if (subtotalPaise < coupon.minBasketPaise) {
      couponError = `Add items worth ${formatINR(coupon.minBasketPaise)} or more to use this coupon.`;
    } else if (coupon.kind === 'PERCENT') {
      if (coupon.value < 1 || coupon.value > 90) throw new Error(`Invalid PERCENT coupon value: ${coupon.value}`);
      discountPaise = Math.floor((subtotalPaise * coupon.value) / 100);
      if (coupon.maxDiscountPaise != null) discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
    } else {
      assertPaise(coupon.value, 'coupon value');
      discountPaise = Math.min(coupon.value, subtotalPaise);
    }
  }

  const merchandisePaise = subtotalPaise - discountPaise;
  const freeShipping = merchandisePaise >= config.freeShippingThresholdPaise;
  const shippingPaise = priced.length === 0 ? 0 : freeShipping ? 0 : config.shippingFeePaise;
  const amountToFreeShippingPaise = Math.max(0, config.freeShippingThresholdPaise - merchandisePaise);

  // GST: inclusive prices extract the included portion for display (total
  // unchanged); exclusive prices add GST on the discounted merchandise.
  let taxPaise = 0;
  if (config.gstRateBps > 0 && merchandisePaise > 0) {
    taxPaise = config.gstPricesIncludeTax
      ? Math.round((merchandisePaise * config.gstRateBps) / (10_000 + config.gstRateBps))
      : Math.round((merchandisePaise * config.gstRateBps) / 10_000);
  }

  const codFeePaise = priced.length > 0 && options.paymentMethod === 'COD' ? config.codFeePaise : 0;

  const totalPaise =
    merchandisePaise + shippingPaise + codFeePaise + (config.gstPricesIncludeTax ? 0 : taxPaise);

  return {
    lines: priced,
    droppedVariantIds: dropped,
    unavailableVariantIds: unavailable,
    quantityAdjustments: adjustments,
    subtotalPaise,
    discountPaise,
    shippingPaise,
    taxPaise,
    codFeePaise,
    totalPaise,
    freeShipping: priced.length > 0 && freeShipping,
    amountToFreeShippingPaise,
    couponError,
  };
}

/** Merge duplicate variant lines (sum, cap 99) — keeps the cookie canonical. Pure. */
export function normalizeCartLines(lines: CartLineInput[]): CartLineInput[] {
  const byId = new Map<string, number>();
  for (const line of lines) {
    if (!line.variantId || !Number.isInteger(line.qty) || line.qty <= 0) continue;
    byId.set(line.variantId, Math.min(99, (byId.get(line.variantId) ?? 0) + line.qty));
  }
  return [...byId.entries()].map(([variantId, qty]) => ({ variantId, qty }));
}

/** Parse the guest-cart cookie. Garbage in -> empty cart, never a crash. */
export function parseCartCookie(raw: string | undefined): CartLineInput[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return normalizeCartLines(
      parsed
        .filter(
          (l): l is CartLineInput =>
            typeof l === 'object' && l !== null &&
            typeof (l as CartLineInput).variantId === 'string' &&
            Number.isInteger((l as CartLineInput).qty),
        )
        .map((l) => ({ variantId: l.variantId, qty: Math.min(Math.max(l.qty, 0), 99) })),
    );
  } catch {
    return [];
  }
}

export function serializeCartCookie(lines: CartLineInput[]): string {
  return JSON.stringify(normalizeCartLines(lines));
}

/** Sanitise a coupon code coming from a cookie/form. Returns '' when unusable. */
export function sanitizeCouponCode(raw: string | null | undefined): string {
  if (!raw) return '';
  const code = raw.trim().toUpperCase().slice(0, 32);
  return /^[A-Z0-9][A-Z0-9_-]*$/.test(code) ? code : '';
}
