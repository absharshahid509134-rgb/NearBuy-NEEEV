/**
 * Catalogue CSV importer.
 *
 *   npm run catalogue:import -- <file>.csv            # dry-run (default): validate + report
 *   npm run catalogue:import -- <file>.csv --apply    # write to PostgreSQL (needs DATABASE_URL)
 *
 * supplier_sku values are preserved verbatim (unique-enforced). Re-running
 * --apply is idempotent per variant_sku (upsert). CSV format: see src/lib/csv.ts.
 */
import { readFileSync } from 'node:fs';
import { parseCatalogueCsv } from '../src/lib/csv';

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  const apply = args.includes('--apply');
  if (!file) {
    console.error('Usage: npm run catalogue:import -- <file>.csv [--apply]');
    process.exit(2);
  }

  const text = readFileSync(file, 'utf8');
  const { rows, errors } = parseCatalogueCsv(text);

  console.log(`Parsed ${rows.length} valid variant row(s) from ${file}`);
  const products = new Set(rows.map((r) => r.productSlug));
  console.log(`Covering ${products.size} product(s).`);
  if (errors.length > 0) {
    console.error('\nValidation errors:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  }
  if (errors.length > 0) {
    console.error('\nFix the CSV and re-run. Nothing was written.');
    process.exit(1);
  }
  if (!apply) {
    console.log('\nDry-run only. Re-run with --apply to write to the database.');
    return;
  }

  if (!process.env.DATABASE_URL) {
    console.error('--apply needs DATABASE_URL (PostgreSQL). See .env.example + docker-compose.yml.');
    process.exit(2);
  }
  const { prisma } = await import('../src/lib/prisma');
  try {
    for (const row of rows) {
      const product = await prisma.product.upsert({
        where: { slug: row.productSlug },
        update: { name: row.productName, isActive: row.isActive },
        create: { slug: row.productSlug, name: row.productName, isActive: row.isActive },
      });
      await prisma.productVariant.upsert({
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
    console.log(`Applied ${rows.length} variant row(s) across ${products.size} product(s).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
