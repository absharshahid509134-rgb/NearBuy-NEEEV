import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { parsePagination, pageCount } from '@/lib/admin-utils';
import { validateProductPayload, type AdminProductInput } from '@/lib/admin-products';
import { isDbConfigured } from '@/lib/catalogue';

/** Shared create-write used by POST here (kept in-route for clarity). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function writeProduct(prisma: any, input: AdminProductInput): Promise<string> {
  const product = await prisma.product.create({
    data: {
      slug: input.slug,
      name: input.name,
      description: input.description,
      category: input.category,
      categoryRefId: input.categoryRefId,
      subcategoryRefId: input.subcategoryRefId,
      supplierName: input.supplierName,
      qikinkProductCode: input.qikinkProductCode,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      status: input.status as any,
      isActive: input.isActive,
      tags: input.tags,
      attributes: { create: Object.entries(input.attributes).map(([key, value]) => ({ key, value })) },
      images: {
        create: input.images.map((url, i) => ({ url, sortOrder: i, isPrimary: i === 0 })),
      },
      variants: {
        create: input.variants.map((v) => ({
          sku: v.sku,
          supplierSku: v.supplierSku,
          size: v.size,
          color: v.color,
          pricePaise: v.pricePaise,
          compareAtPaise: v.compareAtPaise,
          inventoryQty: v.inventoryQty,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          availability: v.availability as any,
          isActive: v.isActive,
          attributes: { create: Object.entries(v.attributes).map(([key, value]) => ({ key, value })) },
          ...(v.imageUrl ? { images: { create: [{ url: v.imageUrl, isPrimary: true }] } } : {}),
        })),
      },
    },
    select: { id: true },
  });
  return product.id;
}

export async function GET(req: Request) {
  const guard = requireAdminApi(req);
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const url = new URL(req.url);
  const { page, pageSize, skip, take } = parsePagination(url.searchParams);
  const q = (url.searchParams.get('q') ?? '').trim();
  const status = (url.searchParams.get('status') ?? '').trim().toUpperCase();
  const category = (url.searchParams.get('category') ?? '').trim();

  const where = {
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { slug: { contains: q, mode: 'insensitive' as const } }, { qikinkProductCode: { contains: q, mode: 'insensitive' as const } }] } : {}),
    ...(status === 'DRAFT' || status === 'PUBLISHED' || status === 'ARCHIVED' ? { status: status as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' } : {}),
    ...(category ? { category } : {}),
  };

  const { prisma } = await import('@/lib/prisma');
  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take,
      include: {
        categoryRef: { select: { name: true } },
        subcategoryRef: { select: { name: true } },
        variants: { select: { id: true, pricePaise: true, isActive: true } },
        images: { take: 1, orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        _count: { select: { variants: true, images: true } },
      },
    }),
  ]);

  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      categoryName: p.categoryRef?.name ?? null,
      subcategoryName: p.subcategoryRef?.name ?? null,
      status: p.status,
      isActive: p.isActive,
      qikinkProductCode: p.qikinkProductCode,
      supplierName: p.supplierName,
      variantCount: p._count.variants,
      imageCount: p._count.images,
      imageUrl: p.images[0]?.url ?? null,
      minPricePaise: p.variants.reduce<number | null>((min: number | null, v: { pricePaise: number | null }) => (v.pricePaise != null && (min == null || v.pricePaise < min) ? v.pricePaise : min), null),
      updatedAt: p.updatedAt,
    })),
    total,
    page,
    pageSize,
    pages: pageCount(total, pageSize),
  });
}

export async function POST(req: Request) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });

  const { value, errors } = validateProductPayload(body);
  if (!value) return NextResponse.json({ error: errors[0] ?? 'Invalid product.', errors }, { status: 422 });

  const { prisma } = await import('@/lib/prisma');
  const slugTaken = await prisma.product.findUnique({ where: { slug: value.slug }, select: { id: true } });
  if (slugTaken) return NextResponse.json({ error: `Slug "${value.slug}" is already in use.` }, { status: 409 });
  if (value.qikinkProductCode) {
    const codeTaken = await prisma.product.findUnique({ where: { qikinkProductCode: value.qikinkProductCode }, select: { id: true } });
    if (codeTaken) return NextResponse.json({ error: `Qikink code "${value.qikinkProductCode}" is already mapped to another product.` }, { status: 409 });
  }
  for (const v of value.variants) {
    const clash = await prisma.productVariant.findFirst({
      where: { OR: [{ sku: v.sku }, { supplierSku: v.supplierSku }] },
      select: { sku: true, supplierSku: true },
    });
    if (clash) {
      return NextResponse.json(
        { error: `Variant SKU ${clash.sku === v.sku ? `"${v.sku}"` : `supplier SKU "${v.supplierSku}"`} already exists in the catalogue.` },
        { status: 409 },
      );
    }
  }

  let id: string;
  try {
    id = await prisma.$transaction(async (tx) => writeProduct(tx, value));
  } catch (err) {
    if (typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002') {
      return NextResponse.json({ error: 'A product or variant with this slug/SKU/code already exists.' }, { status: 409 });
    }
    throw err;
  }

  await audit(guard.session, 'product.created', { productId: id, slug: value.slug, status: value.status, variants: value.variants.length });
  return NextResponse.json({ id, slug: value.slug }, { status: 201 });
}
