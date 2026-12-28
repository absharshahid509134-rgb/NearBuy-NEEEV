/**
 * Variant engine (Phase 5) — generic, data-driven option selection.
 *
 * Dimensions are DERIVED from the variants that actually exist in the DB:
 *   clothing        -> colour, size (+ any configured attributes)
 *   drinkware       -> capacity, colour, material…
 *   phone toys/tech -> compatibility, finish, colour…
 *   home products   -> dimensions, material, finish…
 * Nothing is invented: a value only appears if a real variant carries it,
 * and only real combinations can be selected/purchased. Unavailable or
 * non-existent combinations render disabled and can never reach the cart.
 */
import type { CatalogueProduct, CatalogueVariant } from './catalogue';

export interface VariantDimension {
  /** 'colour' | 'size' | attribute key, e.g. 'capacity' */
  key: string;
  label: string;
  values: string[];
}

export type VariantSelection = Record<string, string>;

const ATTRIBUTE_LABELS: Record<string, string> = {
  capacity: 'Capacity',
  dimensions: 'Dimensions',
  dimension: 'Dimensions',
  compatibility: 'Compatibility',
  compatible_model: 'Compatible model',
  compatible_models: 'Compatible model',
  model: 'Model',
  material: 'Material',
  finish: 'Finish',
  storage: 'Storage',
  quantity: 'Quantity',
  weight: 'Weight',
  scent: 'Scent',
  flavour: 'Flavour',
  flavor: 'Flavour',
};

export function dimensionLabel(key: string): string {
  if (key === 'colour' || key === 'color') return 'Colour';
  if (key === 'size') return 'Size';
  if (ATTRIBUTE_LABELS[key]) return ATTRIBUTE_LABELS[key];
  return key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '3XL', '4XL', '5XL', '6XL'];

function sortDimensionValues(key: string, values: string[]): string[] {
  if (key !== 'size') return values;
  return [...values].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

/** Value of one dimension on a variant (colour/size first-class, rest from attributes). */
export function variantValue(variant: CatalogueVariant, key: string): string | null {
  if (key === 'colour') return variant.color;
  if (key === 'size') return variant.size;
  return variant.attributes[key] ?? null;
}

/**
 * Derive selector dimensions from the product's REAL variants.
 * Order: Colour, Size, then configured attributes (alphabetical).
 * A dimension appears only when at least one variant carries a value;
 * values appear only when some real variant has them.
 */
export function dimensionsForProduct(product: CatalogueProduct): VariantDimension[] {
  const collect = (read: (v: CatalogueVariant) => string | null) => {
    const seen: string[] = [];
    for (const variant of product.variants) {
      const value = read(variant);
      if (value && !seen.includes(value)) seen.push(value);
    }
    return seen;
  };

  const dims: VariantDimension[] = [];
  const colour = collect((v) => v.color);
  if (colour.length > 0) dims.push({ key: 'colour', label: 'Colour', values: colour });
  const size = collect((v) => v.size);
  if (size.length > 0) dims.push({ key: 'size', label: 'Size', values: sortDimensionValues('size', size) });

  const attrKeys = new Set<string>();
  for (const variant of product.variants) {
    for (const key of Object.keys(variant.attributes)) attrKeys.add(key);
  }
  for (const key of [...attrKeys].sort()) {
    const values = collect((v) => v.attributes[key] ?? null);
    if (values.length > 0) dims.push({ key, label: dimensionLabel(key), values });
  }
  return dims;
}

export function isVariantPurchasable(variant: CatalogueVariant): boolean {
  return (
    variant.unitPricePaise != null &&
    variant.availability !== 'OUT_OF_STOCK' &&
    variant.inventoryQty !== 0
  );
}

function matchesSelection(variant: CatalogueVariant, selection: VariantSelection, dims: VariantDimension[]): boolean {
  // Partial selections (mid-choice) only constrain the dimensions picked so far.
  return dims.every((dim) => selection[dim.key] === undefined || variantValue(variant, dim.key) === selection[dim.key]);
}

/** The exact variant for a full selection, or null when that combination does not exist. */
export function findVariant(
  product: CatalogueProduct,
  selection: VariantSelection,
  dims: VariantDimension[] = dimensionsForProduct(product),
): CatalogueVariant | null {
  return product.variants.find((v) => matchesSelection(v, selection, dims)) ?? null;
}

/**
 * Can the shopper pick `value` for `key` (given their other selections)?
 * True only when a PURCHASABLE real variant matches the combined selection.
 */
export function isValueAvailable(
  product: CatalogueProduct,
  selection: VariantSelection,
  key: string,
  value: string,
  dims: VariantDimension[] = dimensionsForProduct(product),
): boolean {
  const combined = { ...selection, [key]: value };
  return product.variants.some((v) => isVariantPurchasable(v) && matchesSelection(v, combined, dims));
}

/** Default selection: the first purchasable variant; else the first variant; else {}. */
export function defaultSelection(product: CatalogueProduct, dims: VariantDimension[] = dimensionsForProduct(product)): VariantSelection {
  const preferred = product.variants.find(isVariantPurchasable) ?? product.variants[0];
  if (!preferred) return {};
  const selection: VariantSelection = {};
  for (const dim of dims) {
    const value = variantValue(preferred, dim.key);
    if (value) selection[dim.key] = value;
  }
  return selection;
}

/** Max quantity for a variant: capped by tracked inventory when present. */
export function maxQuantity(variant: CatalogueVariant | null): number {
  if (!variant) return 99;
  if (variant.inventoryQty != null && variant.inventoryQty > 0) return Math.min(99, variant.inventoryQty);
  return 99;
}
