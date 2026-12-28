import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { validateProductPayload, type AdminProductInput } from '@/lib/admin-products';
import { PRODUCT_STATUSES } from '@/lib/admin-utils';
import { isDbConfigured } from '@/lib/catalogue';

type Ctx = { params: Promise<{ id: string }> };

async function loadProduct(id: string) {
  const { prisma } = await import('@/lib/prisma');
  return prisma.product.findUnique({
    where: { id },
    include: {
      variants: {
        include: {
          attributes: true,
          images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
          _count: { select: { orderItems: true } },
        },
        orderBy: { sku: 'asc' },
      },
      images: { where: { variantId: null }, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
      attributes: { where: { variantId: null } },
    },
  });
}

export async function GET(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });
  const { id } = await ctx.params;
  const product = await loadProduct(id);
  if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  return NextResponse.json({
    product: {
      id: product.id,
      slug: product.slug,
      name: product.name,
      description: product.description,
      category: product.category,
      categoryRefId: product.categoryRefId,
      subcategoryRefId: product.subcategoryRefId,
      supplierName: product.supplierName,
      qikinkProductCode: product.qikinkProductCode,
      status: product.status,
      isActive: product.isActive,
      tags: product.tags,
      images: product.images.map((i) => i.url),
      attributes: Object.fromEntries(product.attributes.map((a) => [a.key, a.value])),
      variants: product.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        supplierSku: v.supplierSku,
        size: v.size,
        color: v.color,
        pricePaise: v.pricePaise,
        compareAtPaise: v.compareAtPaise,
        inventoryQty: v.inventoryQty,
        availability: v.availability,
        isActive: v.isActive,
        attributes: Object.fromEntries(v.attributes.map((a) => [a.key, a.value])),
        imageUrl: v.images[0]?.url ?? null,
        orderItemCount: v._count.orderItems,
      })),
    },
  });
}

/**
 * PATCH semantics:
 *  - { status } and/or { isActive } only  -> quick publish/unpublish/archive toggle.
 *  - full payload (validated)             -> update fields; variants are reconciled
 *    by id (update/create), removed variants are deactivated when orders
 *    reference them (history-safe) or deleted when untouched.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const { id } = await ctx.params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });

  const { prisma } = await import('@/lib/prisma');
  const existing = await prisma.product.findUnique({ where: { id }, select: { id: true, slug: true, status: true } });
  if (!existing) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

  const isQuickToggle =
    ('status' in body || 'isActive' in body) && !('name' in body) && !('variants' in body) && !('slug' in body);

  if (isQuickToggle) {
    const data: { status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'; isActive?: boolean } = {};
    if ('status' in body) {
      const s = String(body.status ?? '').toUpperCase();
      if (!(PRODUCT_STATUSES as readonly string[]).includes(s)) {
        return NextResponse.json({ error: 'Status must be DRAFT, PUBLISHED or ARCHIVED.' }, { status: 422 });
      }
      data.status = s as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    }
    if ('isActive' in body) data.isActive = body.isActive === true;
    const updated = await prisma.product.update({ where: { id }, data, select: { id: true, status: true, isActive: true } });
    await audit(guard.session, 'product.quick_update', { productId: id, ...data });
    return NextResponse.json({ product: updated });
  }

  const { value, errors } = validateProductPayload(body);
  if (!value) return NextResponse.json({ error: errors[0] ?? 'Invalid product.', errors }, { status: 422 });

  if (value.slug !== existing.slug) {
    const clash = await prisma.product.findUnique({ where: { slug: value.slug }, select: { id: true } });
    if (clash) return NextResponse.json({ error: `Slug "${value.slug}" is already in use.` }, { status: 409 });
  }
  if (value.qikinkProductCode) {
    const clash = await prisma.product.findFirst({
      where: { qikinkProductCode: value.qikinkProductCode, NOT: { id } },
      select: { id: true },
    });
    if (clash) return NextResponse.json({ error: `Qikink code "${value.qikinkProductCode}" is mapped to another product.` }, { status: 409 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          slug: value.slug,
          name: value.name,
          description: value.description,
          category: value.category,
          categoryRefId: value.categoryRefId,
          subcategoryRefId: value.subcategoryRefId,
          supplierName: value.supplierName,
          qikinkProductCode: value.qikinkProductCode,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          status: value.status as any,
          isActive: value.isActive,
          tags: value.tags,
        },
      });

      // Images + product attributes: replace set (line = product gallery).
      await tx.productImage.deleteMany({ where: { productId: id, variantId: null } });
      if (value.images.length > 0) {
        await tx.productImage.createMany({
          data: value.images.map((url, i) => ({ productId: id, url, sortOrder: i, isPrimary: i === 0 })),
        });
      }
      await tx.productAttribute.deleteMany({ where: { productId: id, variantId: null } });
      if (Object.keys(value.attributes).length > 0) {
        await tx.productAttribute.createMany({
          data: Object.entries(value.attributes).map(([key, val]) => ({ productId: id, key, value: val })),
        });
      }

      await reconcileVariants(tx, id, value);
    });
  } catch (err) {
    if (typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'A product or variant with this slug/SKU/code already exists.' }, { status: 409 });
    }
    throw err;
  }

  await audit(guard.session, 'product.updated', { productId: id, slug: value.slug, status: value.status, variants: value.variants.length });
  return NextResponse.json({ id, slug: value.slug });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function reconcileVariants(tx: any, productId: string, input: AdminProductInput): Promise<void> {
  const existing = await tx.productVariant.findMany({
    where: { productId },
    include: { _count: { select: { orderItems: true } } },
  });
  const byId = new Map(existing.map((v: { id: string }) => [v.id, v]));
  const keptIds = new Set<string>();

  for (const v of input.variants) {
    const data = {
      sku: v.sku,
      supplierSku: v.supplierSku,
      size: v.size,
      color: v.color,
      pricePaise: v.pricePaise,
      compareAtPaise: v.compareAtPaise,
      inventoryQty: v.inventoryQty,
      availability: v.availability,
      isActive: v.isActive,
    };
    let variantId: string;
    if (v.id && byId.has(v.id)) {
      variantId = v.id;
      await tx.productVariant.update({ where: { id: v.id }, data });
    } else {
      const created = await tx.productVariant.create({ data: { productId, ...data }, select: { id: true } });
      variantId = created.id;
    }
    keptIds.add(variantId);

    await tx.productAttribute.deleteMany({ where: { variantId } });
    if (Object.keys(v.attributes).length > 0) {
      await tx.productAttribute.createMany({
        data: Object.entries(v.attributes).map(([key, value]) => ({ productId, variantId, key, value })),
      });
    }

    await tx.productImage.deleteMany({ where: { variantId } });
    if (v.imageUrl) {
      await tx.productImage.create({ data: { productId, variantId, url: v.imageUrl, isPrimary: true } });
    }
  }

  for (const old of existing) {
    if (keptIds.has(old.id)) continue;
    if (old._count.orderItems > 0) {
      // Referenced by real orders: preserve history, just deactivate.
      await tx.productVariant.update({ where: { id: old.id }, data: { isActive: false } });
    } else {
      await tx.productVariant.delete({ where: { id: old.id } });
    }
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const { id } = await ctx.params;
  const url = new URL(req.url);
  const hard = url.searchParams.get('hard') === '1';

  const { prisma } = await import('@/lib/prisma');
  const product = await prisma.product.findUnique({
    where: { id },
    select: { id: true, slug: true, variants: { select: { _count: { select: { orderItems: true } } } } },
  });
  if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

  const referenced = product.variants.some((v) => v._count.orderItems > 0);
  if (hard && referenced) {
    return NextResponse.json(
      { error: 'This product has orders and cannot be permanently deleted. Archive it instead — order history stays intact.' },
      { status: 409 },
    );
  }

  if (hard) {
    await prisma.product.delete({ where: { id } });
    await audit(guard.session, 'product.deleted', { productId: id, slug: product.slug, hard: true });
    return NextResponse.json({ deleted: true, id });
  }

  await prisma.product.update({
    where: { id },
    data: { status: 'ARCHIVED', isActive: false },
    select: { id: true },
  });
  await audit(guard.session, 'product.archived', { productId: id, slug: product.slug });
  return NextResponse.json({ archived: true, id });
}
