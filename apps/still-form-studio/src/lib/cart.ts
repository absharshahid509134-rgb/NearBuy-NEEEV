/**
 * Cart pricing — pure functions, server is the only pricing authority.
 * The browser may hold variant ids + quantities (cookie cart); prices,
 * discounts, shipping and totals are ALWAYS recomputed here from catalogue
 * data. A tampered client price is ignored because none is ever sent.
 */
import { assertPaise } from './money';

export interface PricedVariant {
  variantId: string;
  supplierSku: string;
  label: string; // "Product — Size · Colour"
  unitPricePaise: number;
}

export interface CartLineInput {
  variantId: string;
  qty: number;
}

export interface PricedLine extends PricedVariant {
  qty: number;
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
}

export const FREE_SHIPPING_THRESHOLD_PAISE = 999_00;
export const SHIPPING_FEE_PAISE = 79_00;

export function priceCart(
  lines: CartLineInput[],
  catalogueByVariantId: Map<string, PricedVariant>,
  coupon?: CouponLike | null,
  now: Date = new Date(),
): {
  lines: PricedLine[];
  droppedVariantIds: string[];
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  taxPaise: number;
  totalPaise: number;
  couponError?: string;
} {
  const priced: PricedLine[] = [];
  const dropped: string[] = [];

  for (const line of lines) {
    if (!Number.isInteger(line.qty) || line.qty < 1 || line.qty > 99) {
      throw new Error(`Invalid quantity for variant ${line.variantId}: ${line.qty}`);
    }
    const variant = catalogueByVariantId.get(line.variantId);
    if (!variant) {
      dropped.push(line.variantId);
      continue;
    }
    assertPaise(variant.unitPricePaise, 'unitPricePaise');
    priced.push({ ...variant, qty: line.qty, lineTotalPaise: variant.unitPricePaise * line.qty });
  }

  const subtotalPaise = priced.reduce((sum, l) => sum + l.lineTotalPaise, 0);

  let discountPaise = 0;
  let couponError: string | undefined;
  if (coupon) {
    if (!coupon.isActive) couponError = 'This coupon is no longer active.';
    else if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) couponError = 'This coupon has expired.';
    else if (subtotalPaise < coupon.minBasketPaise) {
      couponError = `Add items worth ${coupon.minBasketPaise} paise or more to use this coupon.`;
    } else if (coupon.kind === 'PERCENT') {
      if (coupon.value < 1 || coupon.value > 90) throw new Error(`Invalid PERCENT coupon value: ${coupon.value}`);
      discountPaise = Math.floor((subtotalPaise * coupon.value) / 100);
      if (coupon.maxDiscountPaise != null) discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
    } else {
      assertPaise(coupon.value, 'coupon value');
      discountPaise = Math.min(coupon.value, subtotalPaise);
    }
  }

  const shippingPaise =
    priced.length === 0 ? 0 : subtotalPaise - discountPaise >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : SHIPPING_FEE_PAISE;

  // MVP: prices are tax-inclusive (documented on the PDP). taxPaise stays 0
  // until a tax rule is configured — never invent a tax silently.
  const taxPaise = 0;
  const totalPaise = subtotalPaise - discountPaise + shippingPaise + taxPaise;

  return { lines: priced, droppedVariantIds: dropped, subtotalPaise, discountPaise, shippingPaise, taxPaise, totalPaise, couponError };
}

/** Parse the guest-cart cookie. Garbage in -> empty cart, never a crash. */
export function parseCartCookie(raw: string | undefined): CartLineInput[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (l): l is CartLineInput =>
          typeof l === 'object' && l !== null &&
          typeof (l as CartLineInput).variantId === 'string' &&
          Number.isInteger((l as CartLineInput).qty),
      )
      .map((l) => ({ variantId: l.variantId, qty: Math.min(Math.max(l.qty, 0), 99) }))
      .filter((l) => l.qty > 0);
  } catch {
    return [];
  }
}

export function serializeCartCookie(lines: CartLineInput[]): string {
  return JSON.stringify(lines);
}
