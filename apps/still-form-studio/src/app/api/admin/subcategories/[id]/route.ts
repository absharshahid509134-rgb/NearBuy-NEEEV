import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { isDbConfigured } from '@/lib/catalogue';

type Ctx = { params: Promise<{ id: string }> };
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function PATCH(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });

  const { prisma } = await import('@/lib/prisma');
  const existing = await prisma.subcategory.findUnique({ where: { id }, select: { id: true, categoryId: true } });
  if (!existing) return NextResponse.json({ error: 'Subcategory not found.' }, { status: 404 });

  const data: { name?: string; slug?: string; description?: string | null } = {};
  if ('name' in body) {
    data.name = str(body.name, 120);
    if (!data.name) return NextResponse.json({ error: 'Subcategory name cannot be empty.' }, { status: 422 });
  }
  if ('slug' in body) {
    const slug = str(body.slug, 120).toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json({ error: 'Slug must be lowercase letters, numbers and hyphens.' }, { status: 422 });
    }
    const clash = await prisma.subcategory.findFirst({
      where: { categoryId: existing.categoryId, slug, NOT: { id } },
      select: { id: true },
    });
    if (clash) return NextResponse.json({ error: `Subcategory slug "${slug}" already exists in this category.` }, { status: 409 });
    data.slug = slug;
  }
  if ('description' in body) data.description = str(body.description, 500) || null;

  const updated = await prisma.subcategory.update({ where: { id }, data, select: { id: true, slug: true } });
  await audit(guard.session, 'subcategory.updated', { subcategoryId: id, fields: Object.keys(data) });
  return NextResponse.json({ subcategory: updated });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  const { id } = await ctx.params;

  const { prisma } = await import('@/lib/prisma');
  const sub = await prisma.subcategory.findUnique({
    where: { id },
    select: { id: true, slug: true, _count: { select: { products: true } } },
  });
  if (!sub) return NextResponse.json({ error: 'Subcategory not found.' }, { status: 404 });
  if (sub._count.products > 0) {
    return NextResponse.json(
      { error: `This subcategory has ${sub._count.products} product(s). Reassign them first.` },
      { status: 409 },
    );
  }
  await prisma.subcategory.delete({ where: { id } });
  await audit(guard.session, 'subcategory.deleted', { subcategoryId: id, slug: sub.slug });
  return NextResponse.json({ deleted: true, id });
}
