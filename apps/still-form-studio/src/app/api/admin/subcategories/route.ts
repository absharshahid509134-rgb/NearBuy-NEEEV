import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { slugify } from '@/lib/master-catalogue';
import { isDbConfigured } from '@/lib/catalogue';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function POST(req: Request) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  const categoryId = str(body.categoryId, 60);
  const name = str(body.name, 120);
  if (!categoryId) return NextResponse.json({ error: 'Please choose a main category.' }, { status: 422 });
  if (!name) return NextResponse.json({ error: 'Subcategory name is required.' }, { status: 422 });
  const slug = str(body.slug, 120).toLowerCase() || slugify(name);

  const { prisma } = await import('@/lib/prisma');
  const parent = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!parent) return NextResponse.json({ error: 'Main category not found.' }, { status: 404 });
  const clash = await prisma.subcategory.findFirst({ where: { categoryId, slug }, select: { id: true } });
  if (clash) return NextResponse.json({ error: `Subcategory slug "${slug}" already exists in this category.` }, { status: 409 });

  const created = await prisma.subcategory.create({
    data: { categoryId, name, slug, description: str(body.description, 500) || null },
    select: { id: true, slug: true },
  });
  await audit(guard.session, 'subcategory.created', { subcategoryId: created.id, categoryId, slug });
  return NextResponse.json({ subcategory: created }, { status: 201 });
}
