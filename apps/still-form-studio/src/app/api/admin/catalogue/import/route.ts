import { NextResponse } from 'next/server';
import { requireAdminApi, audit } from '@/lib/admin-guard';
import { parseCatalogueCsv } from '@/lib/csv';
import { isDbConfigured } from '@/lib/catalogue';

const MAX_CSV_BYTES = 2 * 1024 * 1024;

/**
 * CSV catalogue import (Phase 9 admin UI over the Phase 1 parser/importer
 * semantics). Body: { csv: string, apply?: boolean }.
 *  - Without apply: dry-run — parse + validate only, writes nothing.
 *  - With apply: upserts products by slug and variants by SKU, preserving
 *    supplier SKUs verbatim. New products start as DRAFT (unpublished)
 *    until an admin reviews & publishes them. Any validation error aborts
 *    the whole import — nothing partial is written.
 */
export async function POST(req: Request) {
  const guard = requireAdminApi(req, { minRole: 'ADMIN', write: true });
  if ('response' in guard) return guard.response;
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database is not configured.' }, { status: 503 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.csv !== 'string') {
    return NextResponse.json({ error: 'Send the CSV text as { csv, apply }.' }, { status: 400 });
  }
  if (body.csv.length > MAX_CSV_BYTES) {
    return NextResponse.json({ error: 'CSV is too large (max 2 MB). Split the import into smaller files.' }, { status: 422 });
  }

  const { rows, errors } = parseCatalogueCsv(body.csv);
  const productSlugs = new Set(rows.map((r) => r.productSlug));
  const summary = { variantRows: rows.length, products: productSlugs.size, errors };

  if (errors.length > 0) {
    return NextResponse.json({ error: 'CSV validation failed — nothing was written.', ...summary }, { status: 422 });
  }
  if (body.apply !== true) {
    return NextResponse.json({ dryRun: true, ...summary });
  }

  const { prisma } = await import('@/lib/prisma');
  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const product = await tx.product.upsert({
        where: { slug: row.productSlug },
        update: { name: row.productName, isActive: row.isActive },
        create: { slug: row.productSlug, name: row.productName, isActive: row.isActive },
      });
      await tx.productVariant.upsert({
        where: { sku: row.variantSku },
        update: {
          supplierSku: row.supplierSku, size: row.size, color: row.color,
          pricePaise: row.pricePaise, compareAtPaise: row.compareAtPaise, isActive: row.isActive,
        },
        create: {
          productId: product.id, sku: row.variantSku, supplierSku: row.supplierSku,
          size: row.size, color: row.color, pricePaise: row.pricePaise,
          compareAtPaise: row.compareAtPaise, isActive: row.isActive,
        },
      });
    }
  });

  await audit(guard.session, 'catalogue.imported', { variantRows: rows.length, products: productSlugs.size });
  return NextResponse.json({ dryRun: false, applied: true, ...summary });
}
