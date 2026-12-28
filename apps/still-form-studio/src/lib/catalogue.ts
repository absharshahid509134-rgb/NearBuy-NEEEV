/**
 * Catalogue access.
 *
 * Source of truth is PostgreSQL (via Prisma) once imported. Until the owner
 * uploads the real catalogue CSV (see scripts/import-catalogue.ts) and a
 * DATABASE_URL is configured, we fall back to SAMPLE_PRODUCTS below so the
 * storefront is demonstrable. Sample SKUs are prefixed `SAMPLE-` and MUST be
 * replaced by the CSV import before launch — they are labelled in the UI.
 */
import type { PricedVariant } from './cart';

export interface CatalogueVariant extends PricedVariant {
  sku: string;
  size: string | null;
  color: string | null;
  compareAtPaise: number | null;
}

export interface CatalogueProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isSample: boolean;
  variants: CatalogueVariant[];
}

function sampleVariant(
  productName: string,
  id: string,
  sku: string,
  supplierSku: string,
  size: string | null,
  color: string | null,
  pricePaise: number,
  compareAtPaise: number | null = null,
): CatalogueVariant {
  return {
    variantId: id,
    sku,
    supplierSku,
    label: size || color ? `${productName} (${[size, color].filter(Boolean).join(' · ')})` : productName,
    size,
    color,
    unitPricePaise: pricePaise,
    compareAtPaise,
  };
}

export const SAMPLE_PRODUCTS: CatalogueProduct[] = [
  {
    id: 'sample-tee',
    slug: 'still-form-tee',
    name: 'Still Form Studio Tee',
    description: 'Sample product — replaced when the real catalogue CSV is imported.',
    isSample: true,
    variants: [
      sampleVariant('Still Form Studio Tee', 'sample-tee-m', 'SAMPLE-TEE-M', 'SAMPLE-SKU-TEE-M', 'M', 'White', 799_00, 999_00),
      sampleVariant('Still Form Studio Tee', 'sample-tee-l', 'SAMPLE-TEE-L', 'SAMPLE-SKU-TEE-L', 'L', 'White', 799_00, 999_00),
      sampleVariant('Still Form Studio Tee', 'sample-tee-xl', 'SAMPLE-TEE-XL', 'SAMPLE-SKU-TEE-XL', 'XL', 'Black', 849_00, 1049_00),
    ],
  },
  {
    id: 'sample-sweatshirt',
    slug: 'still-form-sweatshirt',
    name: 'Still Form Studio Sweatshirt',
    description: 'Sample product — replaced when the real catalogue CSV is imported.',
    isSample: true,
    variants: [
      sampleVariant('Still Form Studio Sweatshirt', 'sample-sw-m', 'SAMPLE-SW-M', 'SAMPLE-SKU-SW-M', 'M', 'Grey', 1499_00, 1899_00),
      sampleVariant('Still Form Studio Sweatshirt', 'sample-sw-l', 'SAMPLE-SW-L', 'SAMPLE-SKU-SW-L', 'L', 'Grey', 1499_00, 1899_00),
    ],
  },
  {
    id: 'sample-tote',
    slug: 'still-form-tote',
    name: 'Still Form Studio Tote',
    description: 'Sample product — replaced when the real catalogue CSV is imported.',
    isSample: true,
    variants: [
      sampleVariant('Still Form Studio Tote', 'sample-tote-os', 'SAMPLE-TOTE-OS', 'SAMPLE-SKU-TOTE-OS', null, 'Natural', 599_00, 749_00),
    ],
  },
];

let cachedDbProducts: CatalogueProduct[] | null = null;

async function loadFromDb(): Promise<CatalogueProduct[] | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const { prisma } = await import('./prisma');
    const products = await prisma.product.findMany({
      where: { isActive: true },
      include: { variants: { where: { isActive: true }, orderBy: { sku: 'asc' } } },
      orderBy: { name: 'asc' },
    });
    if (products.length === 0) return null;
    return products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      isSample: false,
      variants: p.variants.map((v) => ({
        variantId: v.id,
        sku: v.sku,
        supplierSku: v.supplierSku,
        label: `${p.name} (${[v.size, v.color].filter(Boolean).join(' · ') || v.sku})`,
        size: v.size,
        color: v.color,
        unitPricePaise: v.pricePaise,
        compareAtPaise: v.compareAtPaise,
      })),
    }));
  } catch {
    // DB configured but unreachable (e.g. sandbox without Postgres): fall back
    // to samples for display. Checkout refuses to create orders in this state.
    return null;
  }
}

export async function getCatalogue(): Promise<{ products: CatalogueProduct[]; source: 'db' | 'sample' }> {
  if (cachedDbProducts) return { products: cachedDbProducts, source: 'db' };
  const fromDb = await loadFromDb();
  if (fromDb) {
    cachedDbProducts = fromDb;
    return { products: fromDb, source: 'db' };
  }
  return { products: SAMPLE_PRODUCTS, source: 'sample' };
}

export function variantIndex(products: CatalogueProduct[]): Map<string, CatalogueVariant> {
  const map = new Map<string, CatalogueVariant>();
  for (const p of products) for (const v of p.variants) map.set(v.variantId, v);
  return map;
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
