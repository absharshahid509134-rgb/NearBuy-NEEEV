import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/admin-guard';
import { parsePagination, pageCount } from '@/lib/admin-utils';
import { isDbConfigured } from '@/lib/catalogue';
import { aggregateCustomers } from '@/lib/admin-customers';

export async function GET(req: Request) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const url = new URL(req.url);
  const { page, pageSize } = parsePagination(url.searchParams);
  const q = url.searchParams.get('q') ?? '';
  const all = await aggregateCustomers(q);
  const start = (page - 1) * pageSize;
  return NextResponse.json({
    customers: all.slice(start, start + pageSize),
    total: all.length,
    page,
    pageSize,
    pages: pageCount(all.length, pageSize),
  });
}
