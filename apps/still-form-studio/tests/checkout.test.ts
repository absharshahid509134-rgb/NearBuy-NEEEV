import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalIndianState,
  isValidPincode,
  normalizeIndianMobile,
  validateCheckout,
  type CheckoutFormValues,
} from '../src/lib/validation';
import { storeConfigFromEnv, codAvailableFor, codMasterEnabled, type StoreConfig } from '../src/lib/store-config';
import { priceCart, type PricedVariant } from '../src/lib/cart';
import { normalizeCartLines, sanitizeCouponCode } from '../src/lib/cart';

const baseForm: CheckoutFormValues = {
  name: 'Asha Rao',
  email: 'Asha@Example.com',
  phone: '+91 98765 43210',
  houseFlat: 'Flat 4B',
  streetArea: 'MG Road',
  landmark: 'Near Cubbon Park',
  city: 'Bengaluru',
  state: 'karnataka',
  pincode: '560001',
  country: 'India',
  paymentMethod: 'RAZORPAY',
  couponCode: 'welcome10',
};

test('validation: canonicalises a complete Indian checkout form', () => {
  const { values, errors } = validateCheckout(baseForm);
  assert.deepEqual(errors, {});
  assert.equal(values.phone, '9876543210');
  assert.equal(values.email, 'asha@example.com');
  assert.equal(values.state, 'Karnataka');
  assert.equal(values.couponCode, 'WELCOME10');
});

test('validation: mobile accepts +91/91/0/spaced forms, rejects landlines and short numbers', () => {
  assert.equal(normalizeIndianMobile('9876543210'), '9876543210');
  assert.equal(normalizeIndianMobile('+919876543210'), '9876543210');
  assert.equal(normalizeIndianMobile('91 98765 43210'), '9876543210');
  assert.equal(normalizeIndianMobile('09876543210'), '9876543210');
  assert.equal(normalizeIndianMobile('5876543210'), null); // series starts with 5
  assert.equal(normalizeIndianMobile('987654321'), null); // 9 digits
  assert.equal(normalizeIndianMobile('98765abcde'), null);
});

test('validation: PIN must be 6 digits without a leading zero; state aliases canonicalise', () => {
  assert.equal(isValidPincode('560001'), true);
  assert.equal(isValidPincode('060001'), false);
  assert.equal(isValidPincode('56001'), false);
  assert.equal(canonicalIndianState('orissa'), 'Odisha');
  assert.equal(canonicalIndianState('New Delhi'), 'Delhi');
  assert.equal(canonicalIndianState('Narnia'), null);
});

test('validation: collects per-field errors and rejects non-India delivery', () => {
  const { errors } = validateCheckout({
    ...baseForm,
    name: 'A',
    phone: '123',
    houseFlat: '',
    pincode: '0123',
    country: 'USA',
  });
  assert.match(errors.name ?? '', /full name/);
  assert.match(errors.phone ?? '', /mobile/);
  assert.match(errors.houseFlat ?? '', /house/);
  assert.match(errors.pincode ?? '', /PIN/);
  assert.match(errors.country ?? '', /India only/);
});

test('store config: defaults preserve Phase 1-5 behaviour', () => {
  const cfg = storeConfigFromEnv({});
  assert.equal(cfg.shippingFeePaise, 79_00);
  assert.equal(cfg.freeShippingThresholdPaise, 999_00);
  assert.equal(cfg.gstRateBps, 0);
  assert.equal(cfg.gstPricesIncludeTax, true);
  assert.equal(cfg.codEnabled, false);
});

test('store config: parses env, falls back safely on garbage, COD needs fulfilment', () => {
  const cfg = storeConfigFromEnv({
    SHIPPING_FEE_PAISE: '4900',
    FREE_SHIPPING_THRESHOLD_PAISE: '149900',
    GST_RATE_BPS: '1800',
    GST_PRICES_INCLUDE_TAX: 'false',
    COD_ENABLED: 'true',
    COD_FEE_PAISE: '2500',
    COD_EXCLUDED_PIN_PREFIXES: '97, 98, junk, 794',
  });
  assert.equal(cfg.shippingFeePaise, 49_00);
  assert.equal(cfg.freeShippingThresholdPaise, 1499_00);
  assert.equal(cfg.gstRateBps, 1800);
  assert.equal(cfg.gstPricesIncludeTax, false);
  assert.equal(cfg.codFeePaise, 25_00);
  assert.deepEqual(cfg.codExcludedPinPrefixes, ['97', '98', '794']);

  const garbage = storeConfigFromEnv({ SHIPPING_FEE_PAISE: '-5', GST_RATE_BPS: '999999' });
  assert.equal(garbage.shippingFeePaise, 79_00); // safe default, never a negative fee
  assert.equal(garbage.gstRateBps, 10_000); // capped at 100%

  assert.equal(codMasterEnabled(cfg, {}), false); // Qikink not configured -> COD cannot be offered
  assert.equal(codMasterEnabled(cfg, { QIKINK_API_KEY: 'k', QIKINK_API_SECRET: 's' }), true);
});

test('COD availability honours PIN prefix exclusions and order cap', () => {
  const cfg: StoreConfig = {
    ...storeConfigFromEnv({ COD_ENABLED: 'true', COD_MAX_ORDER_PAISE: '500000', COD_EXCLUDED_PIN_PREFIXES: '97' }),
  };
  assert.equal(codAvailableFor(cfg, { pincode: '560001', totalPaise: 1000_00, fulfilmentReady: true }), true);
  assert.equal(codAvailableFor(cfg, { pincode: '971001', totalPaise: 1000_00, fulfilmentReady: true }), false);
  assert.equal(codAvailableFor(cfg, { pincode: '560001', totalPaise: 6000_00, fulfilmentReady: true }), false);
  assert.equal(codAvailableFor(cfg, { pincode: '560001', totalPaise: 1000_00, fulfilmentReady: false }), false);
});

const index = new Map<string, PricedVariant>([
  ['v1', { variantId: 'v1', supplierSku: 'S1', label: 'Tee (M)', unitPricePaise: 1000_00, inventoryQty: 3 }],
  ['v2', { variantId: 'v2', supplierSku: 'S2', label: 'Tote', unitPricePaise: 200_00, availability: 'OUT_OF_STOCK' }],
  ['v3', { variantId: 'v3', supplierSku: 'S3', label: 'Mug', unitPricePaise: 500_00, inventoryQty: 0 }],
]);

test('pricing: custom shipping fee/threshold from config', () => {
  const cfg = storeConfigFromEnv({ SHIPPING_FEE_PAISE: '4900', FREE_SHIPPING_THRESHOLD_PAISE: '149900' });
  const small = priceCart([{ variantId: 'v1', qty: 1 }], index, null, new Date(), { config: cfg });
  assert.equal(small.shippingPaise, 49_00);
  assert.equal(small.amountToFreeShippingPaise, 499_00);
  const big = priceCart([{ variantId: 'v1', qty: 2 }], index, null, new Date(), { config: cfg });
  assert.equal(big.shippingPaise, 0);
  assert.equal(big.freeShipping, true);
});

test('pricing: unavailable variants are excluded and reported, never priced', () => {
  const r = priceCart(
    [{ variantId: 'v1', qty: 1 }, { variantId: 'v2', qty: 1 }, { variantId: 'v3', qty: 1 }],
    index,
  );
  assert.deepEqual(r.unavailableVariantIds, ['v2', 'v3']);
  assert.equal(r.lines.length, 1);
  assert.equal(r.subtotalPaise, 1000_00);
});

test('pricing: quantity is capped to tracked inventory with an adjustment record', () => {
  const r = priceCart([{ variantId: 'v1', qty: 10 }], index);
  assert.equal(r.lines[0].qty, 3);
  assert.equal(r.lines[0].capped, true);
  assert.deepEqual(r.quantityAdjustments, [{ variantId: 'v1', requestedQty: 10, appliedQty: 3 }]);
  assert.equal(r.subtotalPaise, 3000_00);
});

test('pricing: GST inclusive extracts the included portion; exclusive adds it on top', () => {
  const inclusive = storeConfigFromEnv({ GST_RATE_BPS: '1800', GST_PRICES_INCLUDE_TAX: 'true' });
  const r1 = priceCart([{ variantId: 'v1', qty: 1 }], index, null, new Date(), { config: inclusive });
  // ₹1,000 incl. 18% GST -> tax portion = 100000 * 1800/11800 = 15254.23 -> 15254
  assert.equal(r1.taxPaise, 15254);
  assert.equal(r1.totalPaise, 1000_00); // unchanged: tax already in the price

  const exclusive = storeConfigFromEnv({ GST_RATE_BPS: '1800', GST_PRICES_INCLUDE_TAX: 'false' });
  const r2 = priceCart([{ variantId: 'v1', qty: 1 }], index, null, new Date(), { config: exclusive });
  assert.equal(r2.taxPaise, 180_00);
  assert.equal(r2.totalPaise, 1180_00);
});

test('pricing: COD fee applies only to COD orders', () => {
  const cfg = storeConfigFromEnv({ COD_ENABLED: 'true', COD_FEE_PAISE: '2500' });
  const cod = priceCart([{ variantId: 'v1', qty: 1 }], index, null, new Date(), { config: cfg, paymentMethod: 'COD' });
  assert.equal(cod.codFeePaise, 25_00);
  assert.equal(cod.totalPaise, 1025_00);
  const online = priceCart([{ variantId: 'v1', qty: 1 }], index, null, new Date(), { config: cfg, paymentMethod: 'RAZORPAY' });
  assert.equal(online.codFeePaise, 0);
});

test('pricing: coupon usage limit blocks exhausted coupons', () => {
  const r = priceCart([{ variantId: 'v1', qty: 1 }], index, {
    code: 'FULL', kind: 'FLAT', value: 100_00, minBasketPaise: 0, isActive: true, maxUses: 5, usedCount: 5,
  });
  assert.equal(r.discountPaise, 0);
  assert.match(r.couponError ?? '', /limit/);
});

test('cart cookie helpers: duplicates merge to a canonical cart; coupon codes sanitise', () => {
  assert.deepEqual(
    normalizeCartLines([{ variantId: 'a', qty: 2 }, { variantId: 'a', qty: 3 }, { variantId: 'b', qty: 0 }]),
    [{ variantId: 'a', qty: 5 }],
  );
  assert.equal(sanitizeCouponCode(' welcome10 '), 'WELCOME10');
  assert.equal(sanitizeCouponCode('<script>'), '');
  assert.equal(sanitizeCouponCode(''), '');
});
