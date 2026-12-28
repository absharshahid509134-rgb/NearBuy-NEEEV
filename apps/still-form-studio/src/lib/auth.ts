/**
 * Admin authentication (Phase 9 upgrade of the Phase 1 single-admin MVP).
 *
 * Accounts come ONLY from server environment variables — no credential is
 * ever hardcoded in source:
 *   ADMIN_EMAIL / ADMIN_PASSWORD            -> role ADMIN  (full access)
 *   ADMIN_EMAIL / ADMIN_PASSWORD_SCRYPT     -> role ADMIN  (preferred: hashed)
 *   STAFF_EMAIL / STAFF_PASSWORD(_SCRYPT)   -> role STAFF  (orders/customers ops)
 *
 * Sessions are HMAC-SHA256-signed HttpOnly cookies (12h). Passwords are
 * compared in constant time; when a *_SCRYPT hash is configured it is
 * verified with crypto.scrypt. Login attempts are rate-limited in-process
 * (see loginRateLimiter) — for multi-instance deployments move the limiter
 * to shared storage (Redis/DB); the interface stays the same.
 *
 * Token format v2: `sf2.<role>.<exp>.<sig>`; legacy `admin.<exp>.<sig>`
 * tokens are still accepted as ADMIN so rolling deploys don't strand a
 * signed-in admin mid-shift.
 */
import { createHmac, createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'sf_admin';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12h

export type AdminRole = 'ADMIN' | 'STAFF';

export interface AdminSession {
  role: AdminRole;
  /** Account email for the role (from env) — used as audit actor, never a secret. */
  email: string;
  expiresAt: number;
}

function envEmail(role: AdminRole): string {
  return ((role === 'ADMIN' ? process.env.ADMIN_EMAIL : process.env.STAFF_EMAIL) ?? '').trim().toLowerCase();
}

export function staffConfigured(): boolean {
  return Boolean(
    process.env.AUTH_SECRET &&
      envEmail('STAFF') &&
      (process.env.STAFF_PASSWORD_SCRYPT || process.env.STAFF_PASSWORD),
  );
}

export function adminConfigured(): boolean {
  return Boolean(
    process.env.AUTH_SECRET &&
      envEmail('ADMIN') &&
      (process.env.ADMIN_PASSWORD_SCRYPT || process.env.ADMIN_PASSWORD),
  );
}

export function roleConfigured(role: AdminRole): boolean {
  return role === 'ADMIN' ? adminConfigured() : staffConfigured();
}

function sign(payload: string): string {
  return createHmac('sha256', process.env.AUTH_SECRET!).update(payload).digest('hex');
}

// ── Password verification ───────────────────────────────────────────────────

/** Hash a password for ADMIN_PASSWORD_SCRYPT / STAFF_PASSWORD_SCRYPT env vars. */
export function hashPassword(plain: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(plain, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function verifyScryptHash(stored: string, candidate: string): boolean {
  try {
    const parts = stored.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    if (!Number.isInteger(N) || N < 1024 || N > 1_048_576 || !Number.isInteger(r) || !Number.isInteger(p)) return false;
    const salt = Buffer.from(parts[4], 'base64');
    const expected = Buffer.from(parts[5], 'base64');
    if (expected.length === 0) return false;
    const actual = scryptSync(candidate, salt, expected.length, { N, r, p });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = createHash('sha256').update(a).digest();
  const bufB = createHash('sha256').update(b).digest();
  return timingSafeEqual(bufA, bufB);
}

/** Verify a candidate password for a role. Hash env wins over plaintext env. */
export function checkRolePassword(role: AdminRole, candidate: string): boolean {
  if (!candidate) return false;
  const hashed = (role === 'ADMIN' ? process.env.ADMIN_PASSWORD_SCRYPT : process.env.STAFF_PASSWORD_SCRYPT) ?? '';
  if (hashed.trim()) return verifyScryptHash(hashed.trim(), candidate);
  const plain = (role === 'ADMIN' ? process.env.ADMIN_PASSWORD : process.env.STAFF_PASSWORD) ?? '';
  if (!plain) return false;
  return timingSafeStringEqual(plain, candidate);
}

/** Backwards-compatible: ADMIN password check used by older callers. */
export function checkAdminPassword(candidate: string): boolean {
  return checkRolePassword('ADMIN', candidate);
}

/** Which role(s) does this email belong to? ADMIN email wins if both set it. */
export function roleForEmail(email: string): AdminRole | null {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  if (adminConfigured() && clean === envEmail('ADMIN')) return 'ADMIN';
  if (staffConfigured() && clean === envEmail('STAFF')) return 'STAFF';
  return null;
}

// ── Session tokens ──────────────────────────────────────────────────────────

export function issueAdminToken(role: AdminRole = 'ADMIN'): string | null {
  if (!roleConfigured(role)) return null;
  const exp = String(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  const payload = `sf2.${role}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function getAdminSession(token: string | undefined): AdminSession | null {
  if (!token || !process.env.AUTH_SECRET) return null;
  const parts = token.split('.');

  // v2: sf2.<role>.<exp>.<sig>
  if (parts.length === 4 && parts[0] === 'sf2') {
    const [, role, exp, sig] = parts;
    if (role !== 'ADMIN' && role !== 'STAFF') return null;
    if (!roleConfigured(role)) return null;
    const expected = sign(`sf2.${role}.${exp}`);
    if (!timingSafeStringEqual(expected, sig)) return null;
    const expiresAt = Number(exp);
    if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
    return { role, email: envEmail(role), expiresAt };
  }

  // Legacy: admin.<exp>.<sig> (accepted as ADMIN)
  if (parts.length === 3 && parts[0] === 'admin' && adminConfigured()) {
    const [, exp, sig] = parts;
    const expected = sign(`admin.${exp}`);
    if (!timingSafeStringEqual(expected, sig)) return null;
    const expiresAt = Number(exp);
    if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null;
    return { role: 'ADMIN', email: envEmail('ADMIN'), expiresAt };
  }

  return null;
}

export function verifyAdminToken(token: string | undefined): boolean {
  return getAdminSession(token) != null;
}

// ── Login rate limiting (in-process; see note at top of file) ─────────────

export interface RateLimiterOptions {
  maxAttempts?: number;
  windowMs?: number;
  lockoutMs?: number;
}

interface AttemptState {
  failures: number[];
  lockedUntil: number;
}

export class InMemoryRateLimiter {
  private readonly state = new Map<string, AttemptState>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly lockoutMs: number;

  constructor(opts: RateLimiterOptions = {}) {
    this.maxAttempts = opts.maxAttempts ?? 5;
    this.windowMs = opts.windowMs ?? 15 * 60 * 1000;
    this.lockoutMs = opts.lockoutMs ?? 15 * 60 * 1000;
  }

  /** Hash an email+IP pair into a map key (raw PII is never kept as a key). */
  static keyFor(email: string, ip: string): string {
    return createHash('sha256').update(`${email.trim().toLowerCase()}|${ip}`).digest('hex').slice(0, 32);
  }

  check(key: string, now: number = Date.now()): { allowed: true } | { allowed: false; retryAfterMs: number } {
    const s = this.state.get(key);
    if (!s) return { allowed: true };
    this.prune(s, now);
    if (s.lockedUntil > now) return { allowed: false, retryAfterMs: s.lockedUntil - now };
    return { allowed: true };
  }

  recordFailure(key: string, now: number = Date.now()): void {
    const s = this.state.get(key) ?? { failures: [], lockedUntil: 0 };
    this.prune(s, now);
    s.failures.push(now);
    if (s.failures.length >= this.maxAttempts) {
      s.lockedUntil = now + this.lockoutMs;
      s.failures = [];
    }
    this.state.set(key, s);
  }

  recordSuccess(key: string): void {
    this.state.delete(key);
  }

  private prune(s: AttemptState, now: number): void {
    s.failures = s.failures.filter((t) => now - t < this.windowMs);
  }
}

export const loginRateLimiter = new InMemoryRateLimiter({ maxAttempts: 5, windowMs: 15 * 60 * 1000, lockoutMs: 15 * 60 * 1000 });

// ── Misc ────────────────────────────────────────────────────────────────────

export function generateOrderCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `SF-${suffix}`;
}
