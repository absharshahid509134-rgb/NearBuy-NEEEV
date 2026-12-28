/**
 * Minimal single-admin auth (MVP until full user accounts land in Phase 3).
 * Password (env) -> HMAC-signed HttpOnly cookie. Fails closed when
 * AUTH_SECRET / ADMIN_PASSWORD are unset. Change ADMIN_PASSWORD before launch.
 */
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'sf_admin';

export function adminConfigured(): boolean {
  return Boolean(process.env.AUTH_SECRET && process.env.ADMIN_PASSWORD);
}

function sign(payload: string): string {
  return createHmac('sha256', process.env.AUTH_SECRET!).update(payload).digest('hex');
}

export function issueAdminToken(): string | null {
  if (!adminConfigured()) return null;
  const exp = String(Date.now() + 1000 * 60 * 60 * 12); // 12h
  const payload = `admin.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyAdminToken(token: string | undefined): boolean {
  if (!token || !adminConfigured()) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [scope, exp, sig] = parts;
  if (scope !== 'admin' || Number(exp) < Date.now()) return false;
  const expected = sign(`admin.${exp}`);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function checkAdminPassword(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD ?? '';
  if (!expected || !candidate) return false;
  const a = createHash('sha256').update(expected).digest();
  const b = createHash('sha256').update(candidate).digest();
  return timingSafeEqual(a, b);
}

export function generateOrderCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(6);
  // Math.random is fine for a display code (uniqueness enforced by DB @unique);
  // ids themselves are cuid.
  for (let i = 0; i < 6; i++) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  void bytes;
  return `SF-${suffix}`;
}
