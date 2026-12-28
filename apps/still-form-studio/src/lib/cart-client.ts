/**
 * Browser-side cart persistence (Phase 6) — single home for the guest cart
 * cookie so the header badge, PDP panel, cart and checkout can never drift.
 *
 * The cookie carries ONLY {variantId, qty} lines (+ the applied coupon code
 * in its own cookie). It persists 30 days between visits. Prices are never
 * stored client-side; the server reprices on every page/API call.
 */
import {
  CART_COOKIE,
  COUPON_COOKIE,
  normalizeCartLines,
  sanitizeCouponCode,
  type CartLineInput,
} from './cart';

export type { CartLineInput };

const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function readCartCookie(): CartLineInput[] {
  try {
    const raw = document.cookie
      .split('; ')
      .find((c) => c.startsWith(`${CART_COOKIE}=`))
      ?.slice(CART_COOKIE.length + 1);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(decodeURIComponent(raw));
    if (!Array.isArray(parsed)) return [];
    return normalizeCartLines(
      parsed.filter(
        (l): l is CartLineInput =>
          typeof l === 'object' && l !== null &&
          typeof (l as CartLineInput).variantId === 'string' &&
          Number.isInteger((l as CartLineInput).qty),
      ),
    );
  } catch {
    return [];
  }
}

export function writeCartCookie(lines: CartLineInput[]): void {
  const clean = normalizeCartLines(lines);
  document.cookie = `${CART_COOKIE}=${encodeURIComponent(JSON.stringify(clean))}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax`;
  window.dispatchEvent(new Event('sf-cart-changed'));
}

export function clearCartCookie(): void {
  document.cookie = `${CART_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  window.dispatchEvent(new Event('sf-cart-changed'));
}

/** Add (or top up) a variant line. Pure-ish helper used by PDP + cart. */
export function addToCart(variantId: string, qty: number): CartLineInput[] {
  const cart = readCartCookie();
  const existing = cart.find((l) => l.variantId === variantId);
  if (existing) existing.qty = Math.min(99, existing.qty + qty);
  else cart.push({ variantId, qty: Math.min(99, Math.max(1, qty)) });
  writeCartCookie(cart);
  return readCartCookie();
}

export function setLineQty(variantId: string, qty: number): CartLineInput[] {
  const cart = readCartCookie().filter((l) => l.variantId !== variantId);
  if (qty > 0) cart.push({ variantId, qty: Math.min(99, qty) });
  writeCartCookie(cart);
  return readCartCookie();
}

export function removeLine(variantId: string): CartLineInput[] {
  writeCartCookie(readCartCookie().filter((l) => l.variantId !== variantId));
  return readCartCookie();
}

/** Replace one variant with another (size/colour change), preserving qty. */
export function replaceVariant(oldVariantId: string, newVariantId: string): CartLineInput[] {
  const cart = readCartCookie();
  const line = cart.find((l) => l.variantId === oldVariantId);
  const qty = line?.qty ?? 1;
  const rest = cart.filter((l) => l.variantId !== oldVariantId && l.variantId !== newVariantId);
  rest.push({ variantId: newVariantId, qty });
  writeCartCookie(rest);
  return readCartCookie();
}

export function readCouponCookie(): string {
  try {
    const raw = document.cookie
      .split('; ')
      .find((c) => c.startsWith(`${COUPON_COOKIE}=`))
      ?.slice(COUPON_COOKIE.length + 1);
    return sanitizeCouponCode(raw ? decodeURIComponent(raw) : '');
  } catch {
    return '';
  }
}

export function writeCouponCookie(code: string): void {
  const clean = sanitizeCouponCode(code);
  if (clean) {
    document.cookie = `${COUPON_COOKIE}=${encodeURIComponent(clean)}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax`;
  } else {
    document.cookie = `${COUPON_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
  window.dispatchEvent(new Event('sf-cart-changed'));
}

export function clearCouponCookie(): void {
  writeCouponCookie('');
}
