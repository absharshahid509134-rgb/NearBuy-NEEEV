/**
 * Master catalogue importer (Phase 3).
 *
 *   npm run catalogue:import-master            # dry-run: validate + report (default)
 *   npm run catalogue:import-master -- --apply # write to PostgreSQL (needs DATABASE_URL)
 *   npm run catalogue:import-master -- --report=imports/report.json
 *
 * Guarantees:
 *  - Imports exactly the 151 supplied products (see src/lib/master-catalogue.ts).
 *  - Idempotent: upserts by slug, keyed also by sourceRow (S.No). Re-running
 *    updates in place — never duplicates. Existing published/sample products
 *    are untouched (different slugs; master rows are matched by sourceRow/slug).
 *  - Every imported product lands as status=DRAFT, isActive=false (unpublished).
 *  - Qikink codes stored verbatim where supplied, NULL where the upload had
 *    "—". Nothing is invented: no prices, descriptions, images, sizes,
 *    colours, availability or supplier variant IDs are created (the upload
 *    supplied none). Variants are added later via the variant CSV importer.
 *  - Validation errors/warnings are printed and optionally written as JSON.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  MASTER_CATALOGUE,
  STOREFRONT_SLUG_BY_MAIN_CATEGORY,
  masterProductSlug,
  slugify,
  validateMasterCatalogue,
} from '../src/lib/master-catalogue';

function argValue(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

async function main() {
  const apply = process.argv.includes('--apply');
  const report = validateMasterCatalogue();

  console.log('Still Form Studio — master catalogue import');
  console.log(`Products: ${report.total} (with Qikink code: ${report.withCode}, without: ${report.withoutCode})`);
  console.log(`Main categories: ${report.mainCategories.length} · Subcategories: ${report.subCategoryCount}`);
  for (const c of report.mainCategories) console.log(`  - ${c.name}: ${c.count}`);
  for (const w of report.warnings) console.log(`WARNING: ${w}`);
  for (const e of report.errors) console.error(`ERROR: ${e}`);

  if (report.errors.length > 0) {
    console.error('\nValidation failed — nothing written. Fix the data and re-run.');
    writeReport(report, apply ? 'apply-aborted' : 'dry-run');
    process.exit(1);
  }

  if (!apply) {
    console.log('\nDry-run only. Re-run with --apply to write drafts to PostgreSQL.');
    writeReport(report, 'dry-run');
    return;
  }

  if (!process.env.DATABASE_URL) {
    console.error('\n--apply needs DATABASE_URL (PostgreSQL). See .env.example.');
    writeReport(report, 'apply-aborted');
    process.exit(2);
  }

  const { prisma } = await import('../src/lib/prisma');
  const takenSlugs = new Set<string>();
  // Reserve slugs of the 151 (deterministic) before upserting.
  const planned = MASTER_CATALOGUE.map((p) => ({ ...p, slug: masterProductSlug(p, takenSlugs) }));

  try {
    let created = 0;
    let updated = 0;
    for (const p of planned) {
      const category = await prisma.category.upsert({
        where: { slug: slugify(p.mainCategory) },
        update: { name: p.mainCategory },
        create: { slug: slugify(p.mainCategory), name: p.mainCategory },
      });
      const subcategory = await prisma.subcategory.upsert({
        where: { categoryId_slug: { categoryId: category.id, slug: slugify(p.subCategory) } },
        update: { name: p.subCategory },
        create: { categoryId: category.id, slug: slugify(p.subCategory), name: p.subCategory },
      });

      const data = {
        name: p.name,
        category: STOREFRONT_SLUG_BY_MAIN_CATEGORY[p.mainCategory] ?? 'accessories',
        categoryRefId: category.id,
        subcategoryRefId: subcategory.id,
        supplierName: 'Qikink',
        qikinkProductCode: p.qikinkCode,
        sourceRow: p.sno,
        status: 'DRAFT' as const,
        isActive: false,
        description: null,
      };

      const existing = await prisma.product.findFirst({
        where: { OR: [{ slug: p.slug }, { sourceRow: p.sno }] },
        select: { id: true },
      });
      if (existing) {
        // Preserve publication state on re-import: never unpublish a live
        // product just because the master file was re-run.
        await prisma.product.update({
          where: { id: existing.id },
          data: {
            slug: p.slug, name: data.name, category: data.category,
            categoryRefId: data.categoryRefId, subcategoryRefId: data.subcategoryRefId,
            supplierName: data.supplierName, qikinkProductCode: data.qikinkProductCode,
            sourceRow: data.sourceRow,
          },
        });
        updated++;
      } else {
        const product = await prisma.product.create({
          data: { slug: p.slug, ...data },
        });
        await prisma.supplierReference.upsert({
          where: { productId: product.id },
          update: { supplierName: 'Qikink', supplierProductCode: p.qikinkCode },
          create: { productId: product.id, supplierName: 'Qikink', supplierProductCode: p.qikinkCode },
        });
        created++;
      }
    }

    const total = await prisma.product.count({ where: { sourceRow: { not: null } } });
    console.log(`\nImported. Created: ${created} · Updated: ${updated} · Master-catalogue products in DB: ${total} (expected 151)`);
    writeReport({ ...report, totalInDbAfterApply: total } as never, 'applied');
  } finally {
    await prisma.$disconnect();
  }

  function writeReport(rep: unknown, mode: string) {
    const out = argValue('report');
    if (!out) return;
    mkdirSync(dirname(out) || '.', { recursive: true });
    writeFileSync(out, JSON.stringify({ mode, generatedAt: new Date().toISOString(), ...(rep as object) }, null, 2));
    console.log(`Report written to ${out}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
