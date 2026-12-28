/**
 * Catalogue access + taxonomy (Phase 4: database-only storefront).
 *
 * ALL storefront product data comes from PostgreSQL, PUBLISHED products
 * only. When DATABASE_URL is unset/unreachable the storefront returns an
 * empty catalogue with source 'unconfigured' and pages show an honest
 * setup notice — no placeholder products are ever passed off as live.
 * SAMPLE_PRODUCTS survives only as seed/test data (prisma/seed.ts writes
 * them into the DB as labelled samples); it is never rendered directly.
 */
import type { PricedVariant } from './cart';

export interface CatalogueVariant {
  variantId: string;
  sku: string;
  supplierSku: string;
  label: string;
  size: string | null;
  color: string | null;
  /** Null until a real price is supplied (master-catalogue drafts) — never invented. */
  unitPricePaise: number | null;
  compareAtPaise: number | null;
  availability: 'UNKNOWN' | 'IN_STOCK' | 'OUT_OF_STOCK' | 'PREORDER';
  inventoryQty: number | null;
  /** Configured attributes (capacity, dimensions, compatibility, material…) — only real DB values. */
  attributes: Record<string, string>;
  /** Primary variant image URL, when one exists in ProductImage. */
  imageUrl: string | null;
}

export interface CatalogueImage {
  url: string;
  altText: string | null;
  variantId: string | null;
}

export interface CatalogueProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  isSample: boolean;
  /** Storefront taxonomy slug — see CATEGORIES. */
  category: string;
  /** Supplied sub-category name (verbatim), when known. */
  subCategory: string | null;
  /** Real creation date from the DB — drives New Arrivals + "New" badge. */
  createdAt: Date;
  /** Real paid-order count. 0 until payments exist — never faked or displayed. */
  salesCount: number;
  /** Primary product image URL from ProductImage, when one exists. */
  imageUrl: string | null;
  /** Full gallery (product-level images have variantId null). */
  images: CatalogueImage[];
  /** Product-level configured attributes (material, care, capacity…). */
  attributes: Record<string, string>;
  /** Verbatim Qikink product code where supplied, else null. */
  qikinkCode: string | null;
  variants: CatalogueVariant[];
}

export interface CategoryInfo {
  slug: string;
  name: string;
  tagline: string;
  monogram: string;
}

/** The storefront taxonomy (Phase 2). DB products carry one of these slugs. */
export const CATEGORIES: CategoryInfo[] = [
  { slug: 'men', name: 'Men', tagline: 'Considered essentials, printed to order.', monogram: 'M' },
  { slug: 'women', name: 'Women', tagline: 'Soft forms and quiet statements.', monogram: 'W' },
  { slug: 'kids', name: 'Kids', tagline: 'Small sizes, same calm palette.', monogram: 'K' },
  { slug: 'accessories', name: 'Accessories', tagline: 'The everyday carry, refined.', monogram: 'A' },
  { slug: 'home-living', name: 'Home & Living', tagline: 'For rooms that breathe.', monogram: 'H' },
  { slug: 'drinkware', name: 'Drinkware', tagline: 'Morning rituals, made beautiful.', monogram: 'D' },
  { slug: 'stationery', name: 'Stationery', tagline: 'Paper goods for slow thinking.', monogram: 'S' },
  { slug: 'pets', name: 'Pet Collection', tagline: 'For the quiet companions.', monogram: 'P' },
];

export function categoryBySlug(slug: string): CategoryInfo | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function productsInCategory(products: CatalogueProduct[], slug: string): CatalogueProduct[] {
  return products.filter((p) => p.category === slug);
}

/** Case-insensitive search over name, description and category name. */
export function searchCatalogue(products: CatalogueProduct[], query: string): CatalogueProduct[] {
  const q = query.trim().toLowerCase();
  if (!q) return products;
  return products.filter((p) => {
    const cat = categoryBySlug(p.category)?.name ?? p.category;
    return `${p.name} ${p.description ?? ''} ${cat}`.toLowerCase().includes(q);
  });
}

/** Fixed reference date for seed/test samples (DB rows get real now() on seed). */
export const SAMPLE_CREATED_AT = new Date('2026-12-15T00:00:00.000Z');

function sampleProduct(
  slug: string,
  name: string,
  category: string,
  description: string,
  variants: CatalogueVariant[],
): CatalogueProduct {
  return {
    id: `sample-${slug}`, slug, name, description, isSample: true, category,
    subCategory: null, createdAt: SAMPLE_CREATED_AT, salesCount: 0, imageUrl: null,
    images: [], attributes: {}, qikinkCode: null, variants,
  };
}

function v(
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
    availability: 'UNKNOWN',
    inventoryQty: null,
    attributes: {},
    imageUrl: null,
  };
}

export const SAMPLE_PRODUCTS: CatalogueProduct[] = [
  sampleProduct('essential-tee', 'The Essential Tee', 'men', 'A midweight cotton tee with a clean chest print. Printed to order in India.', [
    v('The Essential Tee', 'sample-tee-m', 'SAMPLE-TEE-M', 'SAMPLE-SKU-TEE-M', 'M', 'Ivory', 799_00, 999_00),
    v('The Essential Tee', 'sample-tee-l', 'SAMPLE-TEE-L', 'SAMPLE-SKU-TEE-L', 'L', 'Ivory', 799_00, 999_00),
    v('The Essential Tee', 'sample-tee-xl', 'SAMPLE-TEE-XL', 'SAMPLE-SKU-TEE-XL', 'XL', 'Charcoal', 849_00, 1049_00),
  ]),
  sampleProduct('heavyweight-hoodie', 'Heavyweight Hoodie', 'men', 'Brushed-fleece hoodie with a tonal studio mark. Made when you order it.', [
    v('Heavyweight Hoodie', 'sample-hood-m', 'SAMPLE-HOOD-M', 'SAMPLE-SKU-HOOD-M', 'M', 'Charcoal', 1899_00, 2299_00),
    v('Heavyweight Hoodie', 'sample-hood-l', 'SAMPLE-HOOD-L', 'SAMPLE-SKU-HOOD-L', 'L', 'Charcoal', 1899_00, 2299_00),
  ]),
  sampleProduct('relaxed-tee', 'Relaxed Tee', 'women', 'A softly structured tee with a small-form chest print.', [
    v('Relaxed Tee', 'sample-rtee-s', 'SAMPLE-RTEE-S', 'SAMPLE-SKU-RTEE-S', 'S', 'Sand', 749_00, 949_00),
    v('Relaxed Tee', 'sample-rtee-m', 'SAMPLE-RTEE-M', 'SAMPLE-SKU-RTEE-M', 'M', 'Sand', 749_00, 949_00),
    v('Relaxed Tee', 'sample-rtee-l', 'SAMPLE-RTEE-L', 'SAMPLE-SKU-RTEE-L', 'L', 'Ivory', 749_00, 949_00),
  ]),
  sampleProduct('studio-sweatshirt', 'Studio Sweatshirt', 'women', 'Garment-washed sweatshirt with an embroidered-look print.', [
    v('Studio Sweatshirt', 'sample-sw-m', 'SAMPLE-SW-M', 'SAMPLE-SKU-SW-M', 'M', 'Oat', 1499_00, 1899_00),
    v('Studio Sweatshirt', 'sample-sw-l', 'SAMPLE-SW-L', 'SAMPLE-SKU-SW-L', 'L', 'Oat', 1499_00, 1899_00),
  ]),
  sampleProduct('kids-form-tee', 'Kids Form Tee', 'kids', 'Soft-hand tee for small forms. Printed to order.', [
    v('Kids Form Tee', 'sample-ktee-4', 'SAMPLE-KTEE-4', 'SAMPLE-SKU-KTEE-4', '4–5 yrs', 'Ivory', 549_00, 699_00),
    v('Kids Form Tee', 'sample-ktee-7', 'SAMPLE-KTEE-7', 'SAMPLE-SKU-KTEE-7', '7–8 yrs', 'Sand', 549_00, 699_00),
  ]),
  sampleProduct('canvas-tote', 'Canvas Tote', 'accessories', 'Heavyweight canvas tote with a minimal front print.', [
    v('Canvas Tote', 'sample-tote-os', 'SAMPLE-TOTE-OS', 'SAMPLE-SKU-TOTE-OS', null, 'Natural', 599_00, 749_00),
  ]),
  sampleProduct('studio-cap', 'Studio Cap', 'accessories', 'Six-panel cotton cap with a small centre mark.', [
    v('Studio Cap', 'sample-cap-os', 'SAMPLE-CAP-OS', 'SAMPLE-SKU-CAP-OS', null, 'Charcoal', 499_00, 649_00),
  ]),
  sampleProduct('form-cushion-cover', 'Form Cushion Cover', 'home-living', 'Linen-blend cushion cover with a line-form print. Cover only.', [
    v('Form Cushion Cover', 'sample-cush-45', 'SAMPLE-CUSH-45', 'SAMPLE-SKU-CUSH-45', '45 × 45 cm', 'Ivory', 899_00, 1099_00),
  ]),
  sampleProduct('line-art-poster', 'Line Art Poster', 'home-living', 'A3 matte poster, single line-form artwork. Frame not included.', [
    v('Line Art Poster', 'sample-poster-a3', 'SAMPLE-POSTER-A3', 'SAMPLE-SKU-POSTER-A3', 'A3', 'Ivory', 649_00, 799_00),
  ]),
  sampleProduct('studio-mug', 'Studio Mug', 'drinkware', '320 ml ceramic mug with a quiet form print.', [
    v('Studio Mug', 'sample-mug-320', 'SAMPLE-MUG-320', 'SAMPLE-SKU-MUG-320', '320 ml', 'Ivory', 449_00, 549_00),
  ]),
  sampleProduct('steel-bottle', 'Steel Bottle 750', 'drinkware', 'Vacuum-insulated steel bottle with a minimal wrap print.', [
    v('Steel Bottle 750', 'sample-bottle-750', 'SAMPLE-BOTTLE-750', 'SAMPLE-SKU-BOTTLE-750', '750 ml', 'Matte Black', 999_00, 1249_00),
  ]),
  sampleProduct('form-notebook', 'Form Notebook A5', 'stationery', 'Lay-flat A5 notebook, 192 dotted pages.', [
    v('Form Notebook A5', 'sample-nb-a5', 'SAMPLE-NB-A5', 'SAMPLE-SKU-NB-A5', 'A5', 'Sand', 399_00, 499_00),
  ]),
  sampleProduct('dot-journal', 'Dot Journal', 'stationery', 'A5 dot-grid journal with a cloth-bound spine.', [
    v('Dot Journal', 'sample-journal-a5', 'SAMPLE-JOURNAL-A5', 'SAMPLE-SKU-JOURNAL-A5', 'A5', 'Charcoal', 499_00, 599_00),
  ]),
  sampleProduct('pet-bandana', 'Pet Bandana', 'pets', 'Soft cotton bandana with a small paw-form print.', [
    v('Pet Bandana', 'sample-bandana-s', 'SAMPLE-BANDANA-S', 'SAMPLE-SKU-BANDANA-S', 'S', 'Sand', 349_00, 449_00),
    v('Pet Bandana', 'sample-bandana-m', 'SAMPLE-BANDANA-M', 'SAMPLE-SKU-BANDANA-M', 'M', 'Sand', 349_00, 449_00),
  ]),
  sampleProduct('pet-studio-tee', 'Pet Studio Tee', 'pets', 'A tiny tee for very good models. Printed to order.', [
    v('Pet Studio Tee', 'sample-petee-s', 'SAMPLE-PETEE-S', 'SAMPLE-SKU-PETEE-S', 'S', 'Ivory', 449_00, 549_00),
    v('Pet Studio Tee', 'sample-petee-m', 'SAMPLE-PETEE-M', 'SAMPLE-SKU-PETEE-M', 'M', 'Ivory', 449_00, 549_00),
  ]),
];

let cachedDbProducts: CatalogueProduct[] | null = null;

async function loadFromDb(): Promise<CatalogueProduct[] | null> {
  if (!process.env.DATABASE_URL) return null;
  try {
    const { prisma } = await import('./prisma');
    const products = await prisma.product.findMany({
      // DB-only, PUBLISHED-only: drafts (incl. the 151 master imports) never render.
      where: { isActive: true, status: 'PUBLISHED' },
      include: {
        variants: {
          where: { isActive: true },
          orderBy: { sku: 'asc' },
          include: {
            attributes: true,
            images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
          },
        },
        subcategoryRef: { select: { name: true } },
        images: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }] },
        attributes: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return products.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      isSample: p.supplierName.includes('(sample)'),
      category: p.category || 'accessories',
      subCategory: p.subcategoryRef?.name ?? null,
      createdAt: p.createdAt,
      salesCount: p.salesCount,
      imageUrl: p.images[0]?.url ?? null,
      images: p.images.map((image) => ({ url: image.url, altText: image.altText, variantId: image.variantId })),
      attributes: Object.fromEntries(
        p.attributes.filter((a) => a.variantId == null).map((a) => [a.key, a.value]),
      ),
      qikinkCode: p.qikinkProductCode,
      variants: p.variants.map((variant) => ({
        variantId: variant.id,
        sku: variant.sku,
        supplierSku: variant.supplierSku,
        label: `${p.name} (${[variant.size, variant.color].filter(Boolean).join(' · ') || variant.sku})`,
        size: variant.size,
        color: variant.color,
        unitPricePaise: variant.pricePaise,
        compareAtPaise: variant.compareAtPaise,
        availability: variant.availability,
        inventoryQty: variant.inventoryQty,
        attributes: Object.fromEntries(variant.attributes.map((a) => [a.key, a.value])),
        imageUrl: variant.images[0]?.url ?? null,
      })),
    }));
  } catch {
    // DB unreachable: return null -> 'unconfigured'. Never substitute
    // placeholder products for live data.
    return null;
  }
}

export type CatalogueSource = 'db' | 'unconfigured';

export async function getCatalogue(): Promise<{ products: CatalogueProduct[]; source: CatalogueSource }> {
  if (cachedDbProducts) return { products: cachedDbProducts, source: 'db' };
  const fromDb = await loadFromDb();
  if (fromDb) {
    cachedDbProducts = fromDb;
    return { products: fromDb, source: 'db' };
  }
  return { products: [], source: 'unconfigured' };
}

/** "New" badge rule: created within the last 30 days (real DB timestamp). */
export function isNewArrival(product: CatalogueProduct, now: Date = new Date()): boolean {
  return now.getTime() - product.createdAt.getTime() <= 30 * 24 * 60 * 60 * 1000;
}

/** Lowest real variant price, or null when no variant has a supplied price. */
export function productMinPrice(product: CatalogueProduct): number | null {
  const prices = product.variants.map((variant) => variant.unitPricePaise).filter((price): price is number => price != null);
  return prices.length > 0 ? Math.min(...prices) : null;
}

/**
 * Real discount on the cheapest variant: only when a compare-at price
 * strictly greater than the price exists. Returns whole percent or null.
 */
export function productDiscountPercent(product: CatalogueProduct): number | null {
  let best: number | null = null;
  for (const variant of product.variants) {
    if (variant.unitPricePaise == null || variant.compareAtPaise == null) continue;
    if (variant.compareAtPaise > variant.unitPricePaise) {
      const pct = Math.round((1 - variant.unitPricePaise / variant.compareAtPaise) * 100);
      if (best == null || pct > best) best = pct;
    }
  }
  return best;
}

/** Unique supplied colour names across variants (for swatches). */
export function productColours(product: CatalogueProduct): string[] {
  return [...new Set(product.variants.map((variant) => variant.color).filter((c): c is string => Boolean(c)))];
}

/**
 * Purchasable now: at least one active variant with a real price and
 * availability not marked OUT_OF_STOCK (UNKNOWN = not supplied, treated
 * as available for made-to-order goods; inventoryQty 0 means unavailable
 * only when explicitly tracked).
 */
export function isPurchasable(product: CatalogueProduct): boolean {
  return product.variants.some(
    (variant) =>
      variant.unitPricePaise != null &&
      variant.availability !== 'OUT_OF_STOCK' &&
      variant.inventoryQty !== 0,
  );
}

/**
 * Pricing index for cart/checkout. Variants without a supplied price are
 * excluded (they cannot be priced — priceCart will report them as dropped
 * if a stale cart references one). Prices are never invented.
 */
export function variantIndex(products: CatalogueProduct[]): Map<string, PricedVariant> {
  const map = new Map<string, PricedVariant>();
  for (const p of products) {
    for (const variant of p.variants) {
      if (variant.unitPricePaise == null) continue;
      map.set(variant.variantId, {
        variantId: variant.variantId,
        supplierSku: variant.supplierSku,
        label: variant.label,
        unitPricePaise: variant.unitPricePaise,
        sku: variant.sku,
        productSlug: p.slug,
        productName: p.name,
        size: variant.size,
        color: variant.color,
        attributes: variant.attributes,
        imageUrl: variant.imageUrl ?? p.imageUrl,
        availability: variant.availability,
        inventoryQty: variant.inventoryQty,
      });
    }
  }
  return map;
}

/** Find the catalogue product owning a variant (for cart variant-switching). */
export function productForVariant(products: CatalogueProduct[], variantId: string): CatalogueProduct | undefined {
  return products.find((p) => p.variants.some((v) => v.variantId === variantId));
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
