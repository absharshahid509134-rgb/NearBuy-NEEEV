/**
 * Seed SAMPLE catalogue (clearly-labelled placeholders with SAMPLE- SKUs).
 * Run after migrating:  npm run db:seed
 * Real catalogue import (owner CSV) supersedes this:
 *   npm run catalogue:import -- <file>.csv --apply
 */
import { prisma } from '../src/lib/prisma';

const SAMPLE = [
  {
    slug: 'still-form-tee',
    name: 'Still Form Studio Tee',
    description: 'Sample product — replaced when the real catalogue CSV is imported.',
    variants: [
      { sku: 'SAMPLE-TEE-M', supplierSku: 'SAMPLE-SKU-TEE-M', size: 'M', color: 'White', pricePaise: 799_00, compareAtPaise: 999_00 },
      { sku: 'SAMPLE-TEE-L', supplierSku: 'SAMPLE-SKU-TEE-L', size: 'L', color: 'White', pricePaise: 799_00, compareAtPaise: 999_00 },
      { sku: 'SAMPLE-TEE-XL', supplierSku: 'SAMPLE-SKU-TEE-XL', size: 'XL', color: 'Black', pricePaise: 849_00, compareAtPaise: 1049_00 },
    ],
  },
  {
    slug: 'still-form-sweatshirt',
    name: 'Still Form Studio Sweatshirt',
    description: 'Sample product — replaced when the real catalogue CSV is imported.',
    variants: [
      { sku: 'SAMPLE-SW-M', supplierSku: 'SAMPLE-SKU-SW-M', size: 'M', color: 'Grey', pricePaise: 1499_00, compareAtPaise: 1899_00 },
      { sku: 'SAMPLE-SW-L', supplierSku: 'SAMPLE-SKU-SW-L', size: 'L', color: 'Grey', pricePaise: 1499_00, compareAtPaise: 1899_00 },
    ],
  },
  {
    slug: 'still-form-tote',
    name: 'Still Form Studio Tote',
    description: 'Sample product — replaced when the real catalogue CSV is imported.',
    variants: [
      { sku: 'SAMPLE-TOTE-OS', supplierSku: 'SAMPLE-SKU-TOTE-OS', size: null, color: 'Natural', pricePaise: 599_00, compareAtPaise: 749_00 },
    ],
  },
];

async function main() {
  for (const product of SAMPLE) {
    const created = await prisma.product.upsert({
      where: { slug: product.slug },
      update: { name: product.name, description: product.description, isActive: true },
      create: { slug: product.slug, name: product.name, description: product.description },
    });
    for (const v of product.variants) {
      await prisma.productVariant.upsert({
        where: { sku: v.sku },
        update: { ...v, isActive: true },
        create: { productId: created.id, ...v },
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
