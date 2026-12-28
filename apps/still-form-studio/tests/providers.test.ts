import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
  assertRazorpayConfigured,
  buildCreateOrderPayload,
  verifyCheckoutSignature,
  verifyWebhookSignature,
  ProviderNotConfiguredError,
} from '../src/lib/providers/razorpay';
import {
  assertQikinkConfigured,
  buildPodOrderPayload,
  verifyQikinkWebhookSignature,
} from '../src/lib/providers/qikink';

const SECRET = 'test_secret_do_not_use_in_prod';

test('razorpay: create-order payload carries paise amount + our receipt code', () => {
  assert.deepEqual(buildCreateOrderPayload({ amountPaise: 129900, receipt: 'SF-ABC123' }), {
    amount: 129900,
    currency: 'INR',
    receipt: 'SF-ABC123',
    payment_capture: 1,
  });
  assert.throws(() => buildCreateOrderPayload({ amountPaise: 0, receipt: 'SF-X' }));
  assert.throws(() => buildCreateOrderPayload({ amountPaise: 10.5, receipt: 'SF-X' }));
});

test('razorpay: checkout signature verifies only the genuine signature', () => {
  const sig = createHmac('sha256', SECRET).update('order_1|pay_1').digest('hex');
  assert.equal(verifyCheckoutSignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', razorpaySignature: sig, keySecret: SECRET }), true);
  assert.equal(verifyCheckoutSignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_2', razorpaySignature: sig, keySecret: SECRET }), false);
  assert.equal(verifyCheckoutSignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', razorpaySignature: 'deadbeef', keySecret: SECRET }), false);
  assert.equal(verifyCheckoutSignature({ razorpayOrderId: 'order_1', razorpayPaymentId: 'pay_1', razorpaySignature: sig, keySecret: '' }), false);
});

test('razorpay: webhook signature is over the raw body', () => {
  const body = '{"event":"payment.captured"}';
  const sig = createHmac('sha256', SECRET).update(body).digest('hex');
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: sig, webhookSecret: SECRET }), true);
  assert.equal(verifyWebhookSignature({ rawBody: body + ' ', signature: sig, webhookSecret: SECRET }), false);
  assert.equal(verifyWebhookSignature({ rawBody: body, signature: null, webhookSecret: SECRET }), false);
});

test('razorpay: unconfigured credentials fail closed', () => {
  assert.throws(
    () => assertRazorpayConfigured({ keyId: '', keySecret: '' }),
    ProviderNotConfiguredError,
  );
});

const shipping = {
  name: 'Asha Rao', phone: '9876543210', addressLine1: '1 MG Road',
  city: 'Bengaluru', state: 'Karnataka', pincode: '560001',
};

test('qikink: POD payload maps preserved supplier SKUs + merchant order id', () => {
  const payload = buildPodOrderPayload({
    orderCode: 'SF-ABC123',
    items: [{ supplierSku: 'SUP-TEE-M', qty: 2, designFileUrl: 'https://cdn.example/tee.png' }],
    shipping,
  });
  assert.equal(payload.merchantOrderId, 'SF-ABC123');
  assert.deepEqual(payload.items, [{ supplierSku: 'SUP-TEE-M', qty: 2, designFileUrl: 'https://cdn.example/tee.png' }]);
  assert.equal(payload.shipping.pincode, '560001');
});

test('qikink: missing supplierSku refuses to build (never guesses a mapping)', () => {
  assert.throws(() => buildPodOrderPayload({
    orderCode: 'SF-X', items: [{ supplierSku: '  ', qty: 1 }], shipping,
  }), /supplierSku/);
  assert.throws(() => buildPodOrderPayload({ orderCode: 'SF-X', items: [], shipping }));
});

test('qikink: webhook HMAC verifies; unconfigured fails closed', () => {
  const body = '{"order_id":"qk_1","status":"shipped"}';
  const sig = createHmac('sha256', SECRET).update(body).digest('hex');
  assert.equal(verifyQikinkWebhookSignature({ rawBody: body, signature: sig, secret: SECRET }), true);
  assert.equal(verifyQikinkWebhookSignature({ rawBody: body, signature: sig, secret: 'wrong' }), false);
  assert.throws(
    () => assertQikinkConfigured({ apiKey: '', apiSecret: '', baseUrl: '', webhookSecret: '' }),
    ProviderNotConfiguredError,
  );
});
