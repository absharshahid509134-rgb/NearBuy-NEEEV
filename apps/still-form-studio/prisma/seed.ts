/**
 * Seed SAMPLE catalogue (clearly-labelled placeholders with SAMPLE- SKUs),
 * mirroring SAMPLE_PRODUCTS in src/lib/catalogue.ts so DB and fallback agree.
 * Run after migrating:  npm run db:seed
 * Real catalogue import (owner CSV) supersedes this:
 *   npm run catalogue:import -- <file>.csv --apply
 */
import { prisma } from '../src/lib/prisma';
import { SAMPLE_PRODUCTS } from '../src/lib/catalogue';

async function main() {
  for (const product of SAMPLE_PRODUCTS) {
    const created = await prisma.product.upsert({
      where: { slug: product.slug },
      update: { name: product.name, description: product.description, category: product.category, isActive: true, status: 'PUBLISHED', supplierName: 'Still Form Studio (sample)' },
      create: { slug: product.slug, name: product.name, description: product.description, category: product.category, status: 'PUBLISHED', supplierName: 'Still Form Studio (sample)' },
    });
    for (const variant of product.variants) {
      await prisma.productVariant.upsert({
        where: { sku: variant.sku },
        update: {
          supplierSku: variant.supplierSku, size: variant.size, color: variant.color,
          pricePaise: variant.unitPricePaise, compareAtPaise: variant.compareAtPaise, isActive: true,
        },
        create: {
          productId: created.id, sku: variant.sku, supplierSku: variant.supplierSku,
          size: variant.size, color: variant.color,
          pricePaise: variant.unitPricePaise, compareAtPaise: variant.compareAtPaise,
        },
      });
    }
    console.log(`seeded sample product: ${product.slug} (${product.variants.length} variants)`);
  }
  console.log('NOTE: SAMPLE- SKUs are placeholders. Import the real catalogue CSV before launch.');
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
