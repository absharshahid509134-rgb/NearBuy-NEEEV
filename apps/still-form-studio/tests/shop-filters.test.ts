import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_PRODUCTS,
  isNewArrival,
  isPurchasable,
  productColours,
  productDiscountPercent,
  type CatalogueProduct,
} from '../src/lib/catalogue';
import { applyShopFilters, paginate, parseShopParams, shopUrl } from '../src/lib/shop-filters';

function clone(p: CatalogueProduct, patch: Partial<CatalogueProduct>): CatalogueProduct {
  return { ...p, ...patch, variants: (patch.variants ?? p.variants).map((v) => ({ ...v })) };
}

test('parseShopParams: defaults, rupee->paise, invalid values fall back safely', () => {
  const d = parseShopParams({});
  assert.deepEqual(
    { category: d.category, minPaise: d.minPaise, maxPaise: d.maxPaise, availableOnly: d.availableOnly, sort: d.sort, page: d.page },
    { category: null, minPaise: null, maxPaise: null, availableOnly: false, sort: 'featured', page: 1 },
  );
  const p = parseShopParams({ category: 'men', min: '500', max: '1,299.50', available: '1', sort: 'price-asc', page: '3' });
  assert.equal(p.category, 'men');
  assert.equal(p.minPaise, 500_00);
  assert.equal(p.maxPaise, 129950);
  assert.equal(p.availableOnly, true);
  assert.equal(p.page, 3);
  const junk = parseShopParams({ sort: 'haxx', page: '-2', min: 'abc' });
  assert.equal(junk.sort, 'featured');
  assert.equal(junk.page, 1);
  assert.equal(junk.minPaise, null);
});

test('filters: category + price range + availability compose', () => {
  const all = SAMPLE_PRODUCTS;
  const base = parseShopParams({});
  assert.equal(applyShopFilters(all, { ...base, category: 'pets' }).every((p) => p.category === 'pets'), true);
  assert.ok(applyShopFilters(all, { ...base, category: 'pets' }).length >= 2);

  const under600 = applyShopFilters(all, { ...base, maxPaise: 600_00 });
  assert.ok(under600.length > 0 && under600.length < all.length);
  for (const p of under600) {
    const min = Math.min(...p.variants.map((v) => v.unitPricePaise as number));
    assert.ok(min <= 600_00, `${p.slug} min price above cap`);
  }

  const available = applyShopFilters(all, { ...base, availableOnly: true });
  assert.ok(available.every(isPurchasable));
});

test('sorting: newest by createdAt, best-selling by real salesCount, price asc/desc', () => {
  const base = parseShopParams({});
  const mk = (slug: string, daysAgo: number, sales: number, price: number) => {
    const src = SAMPLE_PRODUCTS[0];
    return clone(src, {
      slug, name: slug, salesCount: sales,
      createdAt: new Date(Date.now() - daysAgo * 86400000),
      variants: [{ ...src.variants[0], variantId: `${slug}-v`, unitPricePaise: price, compareAtPaise: null }],
    });
  };
  const items = [mk('old-popular', 90, 50, 500_00), mk('new-quiet', 1, 0, 900_00), mk('mid', 10, 5, 700_00)];

  const newest = applyShopFilters(items, { ...base, sort: 'newest' }).map((p) => p.slug);
  assert.deepEqual(newest, ['new-quiet', 'mid', 'old-popular']);

  const best = applyShopFilters(items, { ...base, sort: 'best-selling' }).map((p) => p.slug);
  assert.deepEqual(best, ['old-popular', 'mid', 'new-quiet']);

  const asc = applyShopFilters(items, { ...base, sort: 'price-asc' }).map((p) => p.slug);
  assert.deepEqual(asc, ['old-popular', 'mid', 'new-quiet']);

  const desc = applyShopFilters(items, { ...base, sort: 'price-desc' }).map((p) => p.slug);
  assert.deepEqual(desc, ['new-quiet', 'mid', 'old-popular']);
});

test('helpers: New badge (30d rule), real discount only, colours, purchasable', () => {
  const src = SAMPLE_PRODUCTS[0];
  const recent = clone(src, { createdAt: new Date() });
  const old = clone(src, { createdAt: new Date(Date.now() - 90 * 86400000) });
  assert.equal(isNewArrival(recent), true);
  assert.equal(isNewArrival(old), false);

  // Sample tee: 799 vs compare 999 on first variant => real ~20% discount.
  assert.equal(productDiscountPercent(src), 20);
  const noDiscount = clone(src, { variants: src.variants.map((v) => ({ ...v, compareAtPaise: v.unitPricePaise })) });
  assert.equal(productDiscountPercent(noDiscount), null);
  const noCompare = clone(src, { variants: src.variants.map((v) => ({ ...v, compareAtPaise: null })) });
  assert.equal(productDiscountPercent(noCompare), null);

  assert.deepEqual(productColours(src), ['Ivory', 'Charcoal']);

  const outOfStock = clone(src, { variants: src.variants.map((v) => ({ ...v, availability: 'OUT_OF_STOCK' as const })) });
  assert.equal(isPurchasable(outOfStock), false);
  const unpriced = clone(src, { variants: src.variants.map((v) => ({ ...v, unitPricePaise: null })) });
  assert.equal(isPurchasable(unpriced), false);
  assert.equal(isPurchasable(src), true);
});

test('paginate: slices correctly and clamps out-of-range pages', () => {
  const items = Array.from({ length: 30 }, (_, i) => i + 1);
  const p2 = paginate(items, 2, 12);
  assert.equal(p2.items.length, 12);
  assert.equal(p2.items[0], 13);
  assert.equal(p2.pageCount, 3);
  const clamped = paginate(items, 99, 12);
  assert.equal(clamped.page, 3);
  assert.equal(clamped.items.length, 6);
  const empty = paginate([], 5, 12);
  assert.deepEqual(empty.items, []);
  assert.equal(empty.pageCount, 1);
});

test('shopUrl: preserves params, overrides page/category', () => {
  const base = parseShopParams({ category: 'men', sort: 'newest', max: '999' });
  assert.equal(shopUrl(base, { page: 2 }), '/shop?category=men&max=999&sort=newest&page=2');
  assert.equal(shopUrl(base, { category: null, page: 1 }), '/shop?max=999&sort=newest');
  assert.equal(shopUrl(parseShopParams({}), { page: 1 }), '/shop');
});
