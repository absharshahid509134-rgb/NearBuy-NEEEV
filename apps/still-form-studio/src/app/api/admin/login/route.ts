import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, adminConfigured, checkAdminPassword, issueAdminToken } from '@/lib/auth';

export async function POST(req: Request) {
  if (!adminConfigured()) {
    return NextResponse.json({ error: 'Admin is not configured on this deployment.' }, { status: 503 });
  }
  const body = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const expectedEmail = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();

  // Single-admin MVP: ADMIN_EMAIL identifies the account; password comes from env.
  if (!email || email !== expectedEmail || !checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
  }
  const token = issueAdminToken();
  if (!token) return NextResponse.json({ error: 'Admin is not configured.' }, { status: 503 });

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/admin',
    maxAge: 60 * 60 * 12,
  });
  return res;
}
