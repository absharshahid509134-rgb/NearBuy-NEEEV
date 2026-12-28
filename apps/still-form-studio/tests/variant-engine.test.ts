import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogueProduct, CatalogueVariant } from '../src/lib/catalogue';
import {
  defaultSelection,
  dimensionsForProduct,
  findVariant,
  isValueAvailable,
  isVariantPurchasable,
  maxQuantity,
} from '../src/lib/variant-engine';

let seq = 0;
function variant(patch: Partial<CatalogueVariant>): CatalogueVariant {
  seq++;
  return {
    variantId: `v${seq}`,
    sku: `SKU-${seq}`,
    supplierSku: `SUP-${seq}`,
    label: `Variant ${seq}`,
    size: null,
    color: null,
    unitPricePaise: 500_00,
    compareAtPaise: null,
    availability: 'UNKNOWN',
    inventoryQty: null,
    attributes: {},
    imageUrl: null,
    ...patch,
  };
}

function product(variants: CatalogueVariant[]): CatalogueProduct {
  return {
    id: 'p1', slug: 'p1', name: 'Test Product', description: null, isSample: false,
    category: 'accessories', subCategory: null, createdAt: new Date(), salesCount: 0,
    imageUrl: null, images: [], attributes: {}, qikinkCode: null, variants,
  };
}

test('clothing: colour+size dimensions derived only from real variants; sizes ordered', () => {
  const p = product([
    variant({ color: 'Ivory', size: 'L' }),
    variant({ color: 'Ivory', size: 'S' }),
    variant({ color: 'Charcoal', size: 'M' }),
    variant({ color: 'Ivory', size: 'M' }),
  ]);
  const dims = dimensionsForProduct(p);
  assert.deepEqual(dims.map((d) => d.key), ['colour', 'size']);
  assert.deepEqual(dims[0].values, ['Ivory', 'Charcoal']); // appearance order
  assert.deepEqual(dims[1].values, ['S', 'M', 'L']); // canonical size order, not appearance
});

test('clothing: only real combinations selectable; missing combo is null + unavailable', () => {
  const p = product([
    variant({ color: 'Ivory', size: 'S', sku: 'A' }),
    variant({ color: 'Ivory', size: 'M', sku: 'B' }),
    variant({ color: 'Charcoal', size: 'M', sku: 'C' }),
  ]);
  const dims = dimensionsForProduct(p);
  // Charcoal+S does not exist -> never offered as available, never purchasable.
  assert.equal(findVariant(p, { colour: 'Charcoal', size: 'S' }, dims), null);
  assert.equal(isValueAvailable(p, { colour: 'Charcoal' }, 'size', 'S', dims), false);
  assert.equal(isValueAvailable(p, { colour: 'Charcoal' }, 'size', 'M', dims), true);
  assert.equal(findVariant(p, { colour: 'Ivory', size: 'M' }, dims)?.sku, 'B');
});

test('drinkware: capacity + colour + material dimensions from attributes', () => {
  const p = product([
    variant({ color: 'Matte Black', attributes: { capacity: '750 ml', material: 'Steel' } }),
    variant({ color: 'Ivory', attributes: { capacity: '350 ml', material: 'Ceramic' } }),
    variant({ color: 'Matte Black', attributes: { capacity: '350 ml', material: 'Steel' } }),
  ]);
  const dims = dimensionsForProduct(p);
  assert.deepEqual(dims.map((d) => d.key), ['colour', 'capacity', 'material']);
  assert.deepEqual(dims.map((d) => d.label), ['Colour', 'Capacity', 'Material']);
  // Ivory only exists as 350ml Ceramic -> 750ml Ivory is not available.
  assert.equal(isValueAvailable(p, { colour: 'Ivory' }, 'capacity', '750 ml', dims), false);
  assert.equal(isValueAvailable(p, { colour: 'Ivory' }, 'capacity', '350 ml', dims), true);
});

test('phone accessory: compatibility dimension; no size/colour invented when absent', () => {
  const p = product([
    variant({ attributes: { compatibility: 'iPhone 15', finish: 'Clear' } }),
    variant({ attributes: { compatibility: 'iPhone 14', finish: 'Clear' } }),
  ]);
  const dims = dimensionsForProduct(p);
  assert.deepEqual(dims.map((d) => d.key), ['compatibility', 'finish']);
  assert.equal(dims[0].label, 'Compatibility');
  assert.deepEqual(dims[0].values, ['iPhone 15', 'iPhone 14']);
});

test('one-size accessory: colour-only or empty dimensions', () => {
  const colourOnly = product([variant({ color: 'Sand' }), variant({ color: 'Charcoal' })]);
  assert.deepEqual(dimensionsForProduct(colourOnly).map((d) => d.key), ['colour']);
  const plain = product([variant({})]);
  assert.deepEqual(dimensionsForProduct(plain), []);
  assert.equal(defaultSelection(plain, []).v === undefined, true);
});

test('availability: out-of-stock / unpriced / zero-inventory variants are not purchasable', () => {
  assert.equal(isVariantPurchasable(variant({ availability: 'OUT_OF_STOCK' })), false);
  assert.equal(isVariantPurchasable(variant({ unitPricePaise: null })), false);
  assert.equal(isVariantPurchasable(variant({ inventoryQty: 0 })), false);
  assert.equal(isVariantPurchasable(variant({ availability: 'PREORDER' })), true);
  assert.equal(isVariantPurchasable(variant({})), true);

  const p = product([
    variant({ color: 'Ivory', availability: 'OUT_OF_STOCK' }),
    variant({ color: 'Charcoal' }),
  ]);
  const dims = dimensionsForProduct(p);
  assert.equal(isValueAvailable(p, {}, 'colour', 'Ivory', dims), false);
  assert.equal(isValueAvailable(p, {}, 'colour', 'Charcoal', dims), true);
  // Default selection prefers the purchasable variant.
  assert.equal(defaultSelection(p, dims).colour, 'Charcoal');
});

test('default selection: first purchasable variant wins', () => {
  const p = product([
    variant({ color: 'Ivory', size: 'S', unitPricePaise: null }),
    variant({ color: 'Charcoal', size: 'M' }),
  ]);
  const dims = dimensionsForProduct(p);
  assert.deepEqual(defaultSelection(p, dims), { colour: 'Charcoal', size: 'M' });
});

test('maxQuantity: tracked inventory caps quantity', () => {
  assert.equal(maxQuantity(variant({ inventoryQty: 3 })), 3);
  assert.equal(maxQuantity(variant({ inventoryQty: 500 })), 99);
  assert.equal(maxQuantity(variant({ inventoryQty: null })), 99);
  assert.equal(maxQuantity(null), 99);
});

test('variant-specific pricing: findVariant returns the exact priced variant', () => {
  const p = product([
    variant({ size: 'M', unitPricePaise: 499_00 }),
    variant({ size: 'XL', unitPricePaise: 599_00 }),
  ]);
  const dims = dimensionsForProduct(p);
  assert.equal(findVariant(p, { size: 'XL' }, dims)?.unitPricePaise, 599_00);
  assert.equal(findVariant(p, { size: 'M' }, dims)?.unitPricePaise, 499_00);
});
