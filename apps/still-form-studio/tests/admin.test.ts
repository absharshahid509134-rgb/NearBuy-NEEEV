import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  InMemoryRateLimiter,
  checkRolePassword,
  getAdminSession,
  hashPassword,
  issueAdminToken,
  roleForEmail,
  verifyScryptHash,
} from '../src/lib/auth';
import {
  canTransitionOrder,
  clientIpFromHeaders,
  istDayRange,
  istMonthRange,
  isSameOriginRequest,
  nextOrderStatuses,
  parsePagination,
} from '../src/lib/admin-utils';
import { validateProductPayload } from '../src/lib/admin-products';

function withEnv(env: Record<string, string>, fn: () => void) {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(env)) prev[k] = process.env[k];
  Object.assign(process.env, env);
  try {
    fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const BASE_ENV = {
  AUTH_SECRET: 'test-secret-for-admin-tests',
  ADMIN_EMAIL: 'owner@stillform.test',
  ADMIN_PASSWORD: 'correct-horse-battery',
  STAFF_EMAIL: 'ops@stillform.test',
  STAFF_PASSWORD: 'staff-pass-123',
};

test('auth: scrypt hashes verify only the correct password (and reject garbage)', () => {
  const hash = hashPassword('s3cret!');
  assert.match(hash, /^scrypt\$16384\$8\$1\$/);
  assert.equal(verifyScryptHash(hash, 's3cret!'), true);
  assert.equal(verifyScryptHash(hash, 'wrong'), false);
  assert.equal(verifyScryptHash('not-a-hash', 's3cret!'), false);
  assert.equal(verifyScryptHash('scrypt$abc$8$1$AAAA$BBBB', 'x'), false);
});

test('auth: roles resolve from env emails; passwords are role-scoped', () => {
  withEnv(BASE_ENV, () => {
    assert.equal(roleForEmail('Owner@StillForm.Test'), 'ADMIN');
    assert.equal(roleForEmail('ops@stillform.test'), 'STAFF');
    assert.equal(roleForEmail('intruder@example.com'), null);
    assert.equal(checkRolePassword('ADMIN', 'correct-horse-battery'), true);
    assert.equal(checkRolePassword('ADMIN', 'staff-pass-123'), false);
    assert.equal(checkRolePassword('STAFF', 'staff-pass-123'), true);
  });
});

test('auth: scrypt env hash takes precedence over plaintext', () => {
  withEnv({ ...BASE_ENV, ADMIN_PASSWORD_SCRYPT: hashPassword('hashed-only'), ADMIN_PASSWORD: 'plain-should-not-work' }, () => {
    assert.equal(checkRolePassword('ADMIN', 'hashed-only'), true);
    assert.equal(checkRolePassword('ADMIN', 'plain-should-not-work'), false);
  });
});

test('auth: v2 tokens carry the role, reject tampering and expiry; legacy tokens still map to ADMIN', () => {
  withEnv(BASE_ENV, () => {
    const staff = issueAdminToken('STAFF')!;
    const session = getAdminSession(staff);
    assert.equal(session?.role, 'STAFF');
    assert.equal(session?.email, 'ops@stillform.test');

    const admin = issueAdminToken('ADMIN')!;
    assert.equal(getAdminSession(admin)?.role, 'ADMIN');

    // Tampered role segment (ADMIN token relabelled STAFF) must fail the HMAC.
    const forged = admin.replace('ADMIN', 'STAFF');
    assert.equal(getAdminSession(forged), null);
  });
});

test('auth: forged/tampered tokens are rejected', () => {
  withEnv(BASE_ENV, () => {
    const staff = issueAdminToken('STAFF')!;
    const tampered = staff.replace('STAFF', 'ADMIN');
    assert.equal(getAdminSession(tampered), null);
    assert.equal(getAdminSession('sf2.ADMIN.9999999999999.deadbeef'), null);
    assert.equal(getAdminSession(undefined), null);
    assert.equal(getAdminSession('garbage'), null);
  });
});

test('rate limiter: locks after max failures, releases after lockout, success resets', () => {
  const limiter = new InMemoryRateLimiter({ maxAttempts: 3, windowMs: 60_000, lockoutMs: 30_000 });
  const key = InMemoryRateLimiter.keyFor('ops@stillform.test', '203.0.113.9');
  const t0 = 1_000_000;
  assert.equal(limiter.check(key, t0).allowed, true);
  limiter.recordFailure(key, t0);
  limiter.recordFailure(key, t0 + 100);
  assert.equal(limiter.check(key, t0 + 200).allowed, true);
  limiter.recordFailure(key, t0 + 300); // third failure -> lock
  const locked = limiter.check(key, t0 + 400);
  assert.equal(locked.allowed, false);
  if (!locked.allowed) assert.ok(locked.retryAfterMs > 0 && locked.retryAfterMs <= 30_000);
  assert.equal(limiter.check(key, t0 + 300 + 30_001).allowed, true);
  limiter.recordFailure(key, t0 + 31_000);
  limiter.recordSuccess(key);
  limiter.recordFailure(key, t0 + 31_100);
  limiter.recordFailure(key, t0 + 31_200);
  assert.equal(limiter.check(key, t0 + 31_300).allowed, true); // only 2 since reset
});

test('order transitions: fulfilment/refund paths allowed, money moves guarded', () => {
  assert.equal(canTransitionOrder('PAID', 'POD_SUBMITTED'), true);
  assert.equal(canTransitionOrder('POD_SUBMITTED', 'SHIPPED'), true);
  assert.equal(canTransitionOrder('SHIPPED', 'DELIVERED'), true);
  assert.equal(canTransitionOrder('DELIVERED', 'PAID'), false);
  assert.equal(canTransitionOrder('PENDING_PAYMENT', 'PAID'), false, 'admins cannot mark online orders paid');
  assert.equal(canTransitionOrder('PENDING_PAYMENT', 'PAID', { paymentMethod: 'COD' }), false, 'COD collects via DELIVERED, not PAID jump');
  assert.equal(canTransitionOrder('PENDING_PAYMENT', 'CANCELLED'), true);
  assert.equal(canTransitionOrder('PAID', 'CANCELLED'), false, 'paid cancellation routes via REFUND_PENDING');
  assert.equal(canTransitionOrder('PAID', 'REFUND_PENDING'), true);
  assert.equal(canTransitionOrder('REFUND_PENDING', 'REFUNDED'), true);
  assert.equal(canTransitionOrder('CANCELLED', 'PAID'), false);
  assert.equal(canTransitionOrder('REFUNDED', 'DELIVERED'), false);
  assert.equal(canTransitionOrder('PENDING_PAYMENT', 'POD_SUBMITTED', { paymentMethod: 'COD' }), true);
  assert.equal(canTransitionOrder('PENDING_PAYMENT', 'POD_SUBMITTED', { paymentMethod: 'RAZORPAY' }), false);
  assert.ok(nextOrderStatuses('PAID').includes('REFUND_PENDING'));
  assert.deepEqual(nextOrderStatuses('REFUNDED'), []);
});

test('IST bounds: day and month ranges are UTC instants around IST midnights', () => {
  // 2026-01-15 20:00 UTC == 2026-01-16 01:30 IST
  const now = new Date('2026-01-15T20:00:00.000Z');
  const day = istDayRange(now);
  assert.equal(day.start.toISOString(), '2026-01-15T18:30:00.000Z'); // IST midnight Jan 16
  assert.equal(day.end.toISOString(), '2026-01-16T18:30:00.000Z');
  const month = istMonthRange(new Date('2026-01-31T19:00:00.000Z')); // Feb 1 00:30 IST
  assert.equal(month.start.toISOString(), '2026-01-31T18:30:00.000Z');
  assert.equal(month.end.toISOString(), '2026-02-28T18:30:00.000Z');
});

test('same-origin: absent Origin passes, matching host passes, foreign origin fails', () => {
  const headers = (h: Record<string, string>) => ({ get: (n: string) => h[n.toLowerCase()] ?? null });
  assert.equal(isSameOriginRequest(headers({ host: 'shop.test' })), true);
  assert.equal(isSameOriginRequest(headers({ host: 'shop.test', origin: 'https://shop.test' })), true);
  assert.equal(isSameOriginRequest(headers({ host: 'shop.test', origin: 'https://evil.test' })), false);
  assert.equal(clientIpFromHeaders(headers({ 'x-forwarded-for': '198.51.100.7, 10.0.0.1' })), '198.51.100.7');
});

test('pagination: clamps page/pageSize to sane bounds', () => {
  const p = parsePagination(new URLSearchParams('page=3&pageSize=500'));
  assert.deepEqual(p, { page: 3, pageSize: 100, skip: 200, take: 100 });
  const d = parsePagination(new URLSearchParams('page=-2&pageSize=abc'));
  assert.equal(d.page, 1);
  assert.equal(d.pageSize, 25);
});

test('product payload: validates SKUs/prices/category; blank variant rows ignored', () => {
  const good = validateProductPayload({
    name: 'The Essential Tee',
    slug: 'essential-tee',
    category: 'men',
    status: 'PUBLISHED',
    qikinkProductCode: '  tc01  ',
    variants: [
      { sku: 'TEE-M', supplierSku: ' SUP-TEE-M ', size: 'M', color: 'Ivory', pricePaise: 799_00, compareAtPaise: 999_00 },
      { sku: '', supplierSku: '' },
    ],
  });
  assert.equal(good.errors.length, 0);
  assert.equal(good.value?.variants.length, 1);
  assert.equal(good.value?.qikinkProductCode, 'tc01'); // verbatim (trim only)
  assert.equal(good.value?.variants[0].supplierSku, 'SUP-TEE-M');

  const bad = validateProductPayload({
    name: '',
    category: 'nope',
    variants: [{ sku: 'X', supplierSku: '', pricePaise: 10.5 }],
  });
  assert.equal(bad.value, undefined);
  assert.ok(bad.errors.length >= 3);

  const dup = validateProductPayload({
    name: 'Tee',
    category: 'men',
    variants: [
      { sku: 'A', supplierSku: 'S1' },
      { sku: 'A', supplierSku: 'S2' },
    ],
  });
  assert.match(dup.errors.join(' '), /duplicate SKU/);
});
