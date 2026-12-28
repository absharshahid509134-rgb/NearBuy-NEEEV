/**
 * Catalogue CSV export.
 *
 *   npm run catalogue:export                 # master manifest -> stdout
 *   npm run catalogue:export -- out.csv      # master manifest -> file
 *
 * Exports the 151-product master manifest (S.No, categories, name, verbatim
 * Qikink code, slug, draft status). When DATABASE_URL is configured, rows
 * are enriched with live DB status via --db (default: manifest only, so the
 * export is reproducible without a database).
 */
import { writeFileSync } from 'node:fs';
import { MASTER_CATALOGUE, masterCatalogueToCsv } from '../src/lib/master-catalogue';

async function main() {
  const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
  let csv = masterCatalogueToCsv();

  if (process.argv.includes('--db')) {
    if (!process.env.DATABASE_URL) {
      console.error('--db needs DATABASE_URL. Exporting the manifest instead.');
    } else {
      const { prisma } = await import('../src/lib/prisma');
      const rows = await prisma.product.findMany({
        where: { sourceRow: { not: null } },
        orderBy: { sourceRow: 'asc' },
        select: { sourceRow: true, slug: true, status: true, qikinkProductCode: true },
      });
      const byRow = new Map(rows.map((r) => [r.sourceRow!, r]));
      const esc = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
      const lines = ['s_no,main_category,sub_category,product_name,qikink_product_code,slug,status'];
      const taken = new Set<string>();
      const { masterProductSlug } = await import('../src/lib/master-catalogue');
      for (const p of MASTER_CATALOGUE) {
        const db = byRow.get(p.sno);
        lines.push([
          String(p.sno), esc(p.mainCategory), esc(p.subCategory), esc(p.name),
          db?.qikinkProductCode ?? p.qikinkCode ?? '',
          db?.slug ?? masterProductSlug(p, taken),
          db?.status.toLowerCase() ?? 'not-imported',
        ].join(','));
      }
      csv = lines.join('\n') + '\n';
      await prisma.$disconnect();
    }
  }

  if (file) {
    writeFileSync(file, csv);
    console.log(`Wrote ${MASTER_CATALOGUE.length} rows to ${file}`);
  } else {
    process.stdout.write(csv);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
