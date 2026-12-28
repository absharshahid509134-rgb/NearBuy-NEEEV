import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_PRODUCTS,
  CATEGORIES,
  categoryBySlug,
  productsInCategory,
  searchCatalogue,
} from '../src/lib/catalogue';

test('taxonomy: every sample product belongs to a known category', () => {
  const slugs = new Set(CATEGORIES.map((c) => c.slug));
  for (const p of SAMPLE_PRODUCTS) {
    assert.ok(slugs.has(p.category), `${p.slug} has unknown category ${p.category}`);
    assert.ok(p.variants.length > 0, `${p.slug} has no variants`);
    for (const variant of p.variants) {
      assert.ok(variant.supplierSku.startsWith('SAMPLE-'), 'sample SKUs must stay labelled SAMPLE-');
      assert.ok(variant.unitPricePaise == null || (Number.isInteger(variant.unitPricePaise) && variant.unitPricePaise > 0));
    }
  }
});

test('taxonomy: all eight Phase 2 collections are represented in samples', () => {
  for (const c of CATEGORIES) {
    assert.ok(productsInCategory(SAMPLE_PRODUCTS, c.slug).length > 0, `no sample products in ${c.slug}`);
    assert.equal(categoryBySlug(c.slug)?.name, c.name);
  }
  assert.equal(categoryBySlug('nope'), undefined);
});

test('search: matches name, description and category; empty query returns all', () => {
  assert.equal(searchCatalogue(SAMPLE_PRODUCTS, '').length, SAMPLE_PRODUCTS.length);
  assert.ok(searchCatalogue(SAMPLE_PRODUCTS, 'mug').some((p) => p.slug === 'studio-mug'));
  assert.ok(searchCatalogue(SAMPLE_PRODUCTS, 'STATIONERY').length >= 2);
  assert.ok(searchCatalogue(SAMPLE_PRODUCTS, 'bandana').some((p) => p.category === 'pets'));
  assert.equal(searchCatalogue(SAMPLE_PRODUCTS, 'zzz-no-match').length, 0);
});

test('samples: slugs and variant SKUs are unique (import-shape sanity)', () => {
  const slugs = SAMPLE_PRODUCTS.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const skus = SAMPLE_PRODUCTS.flatMap((p) => p.variants.map((variant) => variant.supplierSku));
  assert.equal(new Set(skus).size, skus.length);
});
