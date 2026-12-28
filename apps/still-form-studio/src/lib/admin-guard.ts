/**
 * Admin guards (Phase 9) — one place that decides who may enter admin
 * pages and admin APIs.
 *
 * Pages: requireAdminPage() redirects to /admin/login (optionally requiring
 * a minimum role). APIs: requireAdminApi() returns the session or a JSON
 * 401/403 and — for mutating requests — enforces a same-origin check.
 * Every mutating handler also writes an audit record via audit().
 *
 * Role matrix:
 *   ADMIN — everything (products, categories, orders, customers, import/export, audit)
 *   STAFF — read everything; orders + customers ops (status, tracking, notes); no product/catalogue writes
 */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { ADMIN_COOKIE, getAdminSession, type AdminRole, type AdminSession } from './auth';
import { isSameOriginRequest } from './admin-utils';

export type { AdminRole, AdminSession };

/** Parse a single cookie out of a raw Cookie header (API handlers). */
export function cookieFromHeader(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return undefined;
}

/** Session for server-component pages. */
export async function getPageSession(): Promise<AdminSession | null> {
  const store = await cookies();
  return getAdminSession(store.get(ADMIN_COOKIE)?.value);
}

/** Guard for admin pages: redirects to login when unauthenticated/under-roled. */
export async function requireAdminPage(minRole: AdminRole = 'STAFF'): Promise<AdminSession> {
  const session = await getPageSession();
  if (!session) redirect('/admin/login');
  if (minRole === 'ADMIN' && session.role !== 'ADMIN') redirect('/admin');
  return session!;
}

export type AdminApiResult = { session: AdminSession } | { response: NextResponse };

/**
 * Guard for admin API routes. `write: true` additionally requires a
 * same-origin request (CSRF defence in depth on top of SameSite=Lax).
 */
export function requireAdminApi(
  req: Request,
  opts: { minRole?: AdminRole; write?: boolean } = {},
): AdminApiResult {
  const token = cookieFromHeader(req.headers.get('cookie'), ADMIN_COOKIE);
  const session = getAdminSession(token);
  if (!session) {
    return { response: NextResponse.json({ error: 'Admin sign-in required.' }, { status: 401 }) };
  }
  if (opts.minRole === 'ADMIN' && session.role !== 'ADMIN') {
    return { response: NextResponse.json({ error: 'This action needs the ADMIN role.' }, { status: 403 }) };
  }
  if (opts.write && !isSameOriginRequest(req.headers)) {
    return { response: NextResponse.json({ error: 'Cross-origin admin request rejected.' }, { status: 403 }) };
  }
  return { session };
}

/**
 * Best-effort audit write. Never throws into the request path and never
 * stores secrets: callers pass field names/values of operational changes
 * (statuses, tracking codes, counts) — never passwords, tokens or payment
 * secrets. Without a database the audit trail is simply unavailable.
 */
export async function audit(session: AdminSession, action: string, meta?: Record<string, unknown>): Promise<void> {
  try {
    const { prisma } = await import('./prisma');
    await prisma.auditLog.create({
      data: {
        actor: `${session.role} ${session.email}`.trim(),
        action,
        meta: (meta ?? undefined) as never,
      },
    });
  } catch {
    // Audit must never break the admin action it records.

  }
}
