import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { slugify } from '@/lib/master-catalogue';
import { isDbConfigured } from '@/lib/catalogue';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function GET(req: Request) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  const { prisma } = await import('@/lib/prisma');
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      subcategories: { orderBy: { name: 'asc' }, include: { _count: { select: { products: true } } } },
      _count: { select: { products: true } },
    },
  });
  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  const name = str(body.name, 120);
  if (!name) return NextResponse.json({ error: 'Category name is required.' }, { status: 422 });
  const slug = str(body.slug, 120).toLowerCase() || slugify(name);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return NextResponse.json({ error: 'Slug must be lowercase letters, numbers and hyphens.' }, { status: 422 });
  }

  const { prisma } = await import('@/lib/prisma');
  const clash = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
  if (clash) return NextResponse.json({ error: `Category slug "${slug}" already exists.` }, { status: 409 });

  const sortOrder = typeof body.sortOrder === 'number' && Number.isInteger(body.sortOrder) ? body.sortOrder : 0;
  const created = await prisma.category.create({
    data: { name, slug, description: str(body.description, 500) || null, sortOrder, isActive: body.isActive !== false },
    select: { id: true, slug: true },
  });
  await audit(guard.session, 'category.created', { categoryId: created.id, slug });
  return NextResponse.json({ category: created }, { status: 201 });
}
