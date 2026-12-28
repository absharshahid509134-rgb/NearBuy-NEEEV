import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, getAdminSession } from '@/lib/auth';
import { audit, cookieFromHeader } from '@/lib/admin-guard';
import { isSameOriginRequest } from '@/lib/admin-utils';

export async function POST(req: Request) {
  const session = getAdminSession(cookieFromHeader(req.headers.get('cookie'), ADMIN_COOKIE));
  if (session && isSameOriginRequest(req.headers)) {
    await audit(session, 'admin.logout');
  }
  const res = NextResponse.redirect(new URL('/admin/login', req.url));
  res.cookies.set(ADMIN_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  // Also clear the legacy Path=/admin cookie value if present.
  res.cookies.set(ADMIN_COOKIE, '', { httpOnly: true, path: '/admin', maxAge: 0 });
  return res;
}
