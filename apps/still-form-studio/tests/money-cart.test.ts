import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatINR, parseINRToPaise } from '../src/lib/money';
import { parseCartCookie, priceCart, type PricedVariant } from '../src/lib/cart';

test('money: formatINR renders whole rupees without decimals, paise with two', () => {
  assert.equal(formatINR(118_00), '₹118');
  assert.equal(formatINR(118_50), '₹118.50');
  assert.equal(formatINR(1299_00), '₹1,299');
  assert.equal(formatINR(0), '₹0');
});

test('money: parseINRToPaise accepts Indian formats and rejects junk', () => {
  assert.equal(parseINRToPaise('499'), 499_00);
  assert.equal(parseINRToPaise('₹1,299.50'), 129950);
  assert.equal(parseINRToPaise(' 799.5 '), 79950);
  assert.throws(() => parseINRToPaise('-5'));
  assert.throws(() => parseINRToPaise('abc'));
  assert.throws(() => parseINRToPaise('10.999'));
});

test('money: formatINR rejects non-integer paise (float money bug guard)', () => {
  assert.throws(() => formatINR(10.5));
});

const catalogue = new Map<string, PricedVariant>([
  ['v1', { variantId: 'v1', supplierSku: 'SUP-TEE-M', label: 'Tee (M)', unitPricePaise: 799_00 }],
  ['v2', { variantId: 'v2', supplierSku: 'SUP-TOTE', label: 'Tote', unitPricePaise: 599_00 }],
]);

test('cart: subtotal, shipping threshold (free >= ₹999)', () => {
  const small = priceCart([{ variantId: 'v2', qty: 1 }], catalogue);
  assert.equal(small.subtotalPaise, 599_00);
  assert.equal(small.shippingPaise, 79_00);
  assert.equal(small.totalPaise, 678_00);

  const big = priceCart([{ variantId: 'v1', qty: 2 }], catalogue);
  assert.equal(big.subtotalPaise, 1598_00);
  assert.equal(big.shippingPaise, 0);
  assert.equal(big.totalPaise, 1598_00);
});

test('cart: unknown variants are dropped and reported, never priced', () => {
  const r = priceCart([{ variantId: 'ghost', qty: 1 }, { variantId: 'v1', qty: 1 }], catalogue);
  assert.deepEqual(r.droppedVariantIds, ['ghost']);
  assert.equal(r.lines.length, 1);
});

test('cart: PERCENT coupon honours cap; FLAT honours minimum basket', () => {
  const lines = [{ variantId: 'v1', qty: 2 }]; // ₹1,598
  const percent = priceCart(lines, catalogue, {
    code: 'X', kind: 'PERCENT', value: 50, minBasketPaise: 0, maxDiscountPaise: 150_00, isActive: true,
  });
  assert.equal(percent.discountPaise, 150_00);

  const flatTooSmall = priceCart([{ variantId: 'v2', qty: 1 }], catalogue, {
    code: 'Y', kind: 'FLAT', value: 50_00, minBasketPaise: 999_00, isActive: true,
  });
  assert.equal(flatTooSmall.discountPaise, 0);
  assert.match(flatTooSmall.couponError ?? '', /worth/);

  const expired = priceCart(lines, catalogue, {
    code: 'Z', kind: 'FLAT', value: 100_00, minBasketPaise: 0, isActive: true, expiresAt: new Date(Date.now() - 1000),
  });
  assert.equal(expired.discountPaise, 0);
  assert.match(expired.couponError ?? '', /expired/);
});

test('cart: invalid quantities throw instead of mispricing', () => {
  assert.throws(() => priceCart([{ variantId: 'v1', qty: 0 }], catalogue));
  assert.throws(() => priceCart([{ variantId: 'v1', qty: 1.5 }], catalogue));
});

test('cart cookie: garbage yields empty cart; valid round-trips', () => {
  assert.deepEqual(parseCartCookie(undefined), []);
  assert.deepEqual(parseCartCookie('not-json{{'), []);
  assert.deepEqual(parseCartCookie('[{"variantId":"v1","qty":2},{"bad":1}]'), [{ variantId: 'v1', qty: 2 }]);
});
