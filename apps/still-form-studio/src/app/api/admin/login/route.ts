import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE,
  InMemoryRateLimiter,
  SESSION_MAX_AGE_SECONDS,
  adminConfigured,
  checkRolePassword,
  issueAdminToken,
  loginRateLimiter,
  roleForEmail,
  staffConfigured,
  type AdminRole,
} from '@/lib/auth';
import { clientIpFromHeaders, isSameOriginRequest } from '@/lib/admin-utils';

/**
 * Admin sign-in (Phase 9). Supports ADMIN and STAFF env accounts, hashed
 * (*_SCRYPT) or plaintext env passwords, constant-time verification,
 * per email+IP rate limiting (5 failures -> 15 min lockout, HTTP 429),
 * same-origin enforcement, and audit logging of outcomes. Passwords,
 * tokens and raw emails/IPs are never logged (audit meta holds only the
 * role + outcome).
 */
export async function POST(req: Request) {
  if (!adminConfigured() && !staffConfigured()) {
    return NextResponse.json({ error: 'Admin is not configured on this deployment.' }, { status: 503 });
  }
  if (!isSameOriginRequest(req.headers)) {
    return NextResponse.json({ error: 'Cross-origin sign-in rejected.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  const ip = clientIpFromHeaders(req.headers);
  const key = InMemoryRateLimiter.keyFor(email, ip);
  const gate = loginRateLimiter.check(key);
  if (!gate.allowed) {
    const retryAfterSec = Math.max(1, Math.ceil(gate.retryAfterMs / 1000));
    return NextResponse.json(
      { error: 'Too many failed sign-in attempts. Please wait and try again.' },
      { status: 429, headers: { 'Retry-After': String(retryAfterSec) } },
    );
  }

  const role: AdminRole | null = email ? roleForEmail(email) : null;
  const ok = role !== null && checkRolePassword(role, password);

  if (!ok) {
    loginRateLimiter.recordFailure(key);
    await auditAuth(role ?? 'STAFF', 'admin.login.failed');
    return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
  }

  loginRateLimiter.recordSuccess(key);
  const token = issueAdminToken(role!);
  if (!token) return NextResponse.json({ error: 'Admin is not configured.' }, { status: 503 });

  await auditAuth(role!, 'admin.login.success');
  const res = NextResponse.json({ ok: true, role });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/', // must cover /admin pages AND /api/admin/* routes
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
}

async function auditAuth(role: AdminRole, action: string): Promise<void> {
  try {
    const { prisma } = await import('@/lib/prisma');
    await prisma.auditLog.create({ data: { actor: `system (${role})`, action, meta: { role } } });
  } catch {
    // No DB -> no audit trail; sign-in security does not depend on it.
  }
}
