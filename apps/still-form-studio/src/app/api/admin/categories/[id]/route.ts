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
  const existing = await prisma.category.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!existing) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });

  const data: { name?: string; slug?: string; description?: string | null; sortOrder?: number; isActive?: boolean } = {};
  if ('name' in body) {
    data.name = str(body.name, 120);
    if (!data.name) return NextResponse.json({ error: 'Category name cannot be empty.' }, { status: 422 });
  }
  if ('slug' in body) {
    const slug = str(body.slug, 120).toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json({ error: 'Slug must be lowercase letters, numbers and hyphens.' }, { status: 422 });
    }
    if (slug !== existing.slug) {
      const clash = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
      if (clash) return NextResponse.json({ error: `Category slug "${slug}" already exists.` }, { status: 409 });
    }
    data.slug = slug;
  }
  if ('description' in body) data.description = str(body.description, 500) || null;
  if ('sortOrder' in body && typeof body.sortOrder === 'number' && Number.isInteger(body.sortOrder)) data.sortOrder = body.sortOrder;
  if ('isActive' in body) data.isActive = body.isActive === true;

  const updated = await prisma.category.update({ where: { id }, data, select: { id: true, slug: true } });
  await audit(guard.session, 'category.updated', { categoryId: id, fields: Object.keys(data) });
  return NextResponse.json({ category: updated });
}

export async function DELETE(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  const { id } = await ctx.params;

  const { prisma } = await import('@/lib/prisma');
  const category = await prisma.category.findUnique({
    where: { id },
    select: { id: true, slug: true, _count: { select: { products: true } } },
  });
  if (!category) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
  if (category._count.products > 0) {
    return NextResponse.json(
      { error: `This category has ${category._count.products} product(s). Reassign or archive them first, or deactivate the category instead.` },
      { status: 409 },
    );
  }
  await prisma.category.delete({ where: { id } });
  await audit(guard.session, 'category.deleted', { categoryId: id, slug: category.slug });
  return NextResponse.json({ deleted: true, id });
}
