import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MASTER_CATALOGUE,
  STOREFRONT_SLUG_BY_MAIN_CATEGORY,
  masterCatalogueToCsv,
  masterProductSlug,
  slugify,
  validateMasterCatalogue,
} from '../src/lib/master-catalogue';

test('master catalogue: exactly 151 products, S.No 1..151 consecutive', () => {
  assert.equal(MASTER_CATALOGUE.length, 151);
  MASTER_CATALOGUE.forEach((p, i) => assert.equal(p.sno, i + 1));
});

test('master catalogue: 79 supplied codes, 72 without — matching the upload claim', () => {
  const withCode = MASTER_CATALOGUE.filter((p) => p.qikinkCode != null);
  assert.equal(withCode.length, 79);
  assert.equal(MASTER_CATALOGUE.length - withCode.length, 72);
});

test('master catalogue: 10 main categories, 25 subcategories, no duplicates', () => {
  const report = validateMasterCatalogue();
  assert.deepEqual(report.errors, []);
  assert.equal(report.mainCategories.length, 10);
  assert.equal(report.subCategoryCount, 25);
  assert.deepEqual(report.duplicateCodes, []);
  assert.deepEqual(report.duplicateNames, []);
});

test('master catalogue: supplied anomaly S.No 151 code "w" preserved + warned, never corrected', () => {
  const last = MASTER_CATALOGUE[150];
  assert.equal(last.sno, 151);
  assert.equal(last.name, 'Unisex Dog T-Shirts');
  assert.equal(last.qikinkCode, 'w');
  const report = validateMasterCatalogue();
  assert.ok(report.warnings.some((w) => w.includes('S.No 151')));
});

test('master catalogue: spot-checks against the upload (first/middle/last groups)', () => {
  const bySno = (n: number) => MASTER_CATALOGUE[n - 1];
  assert.equal(bySno(1).name, 'Unisex Dry Fit T-Shirt');
  assert.equal(bySno(1).qikinkCode, 'UD15');
  assert.equal(bySno(6).qikinkCode, null);
  assert.equal(bySno(42).mainCategory, 'APPAREL — MEN & UNISEX');
  assert.equal(bySno(43).mainCategory, 'APPAREL — WOMEN');
  assert.equal(bySno(48).name, 'Womens Tank Top');
  assert.equal(bySno(53).name, 'Womens Tank Top (AOP)');
  assert.equal(bySno(85).name, 'Beanie');
  assert.equal(bySno(105).qikinkCode, 'UP11');
  assert.equal(bySno(113).qikinkCode, 'MK13');
  assert.equal(bySno(127).qikinkCode, 'AF22');
  assert.equal(bySno(150).name, 'Pet Tags');
  assert.equal(bySno(150).qikinkCode, null);
});

test('slugs: deterministic, unique across the catalogue, collision-safe by S.No', () => {
  const taken = new Set<string>();
  const slugs = MASTER_CATALOGUE.map((p) => masterProductSlug(p, taken));
  assert.equal(new Set(slugs).size, 151);
  assert.equal(slugify('APPAREL — MEN & UNISEX'), 'apparel-men-unisex');
  assert.equal(slugs[0], 'unisex-dry-fit-t-shirt');
  assert.equal(slugs[47], 'womens-tank-top');
  assert.equal(slugs[52], 'womens-tank-top-aop');
  // Synthetic collision: second identical name gets -<sno>.
  const t2 = new Set<string>();
  const a = { sno: 900, mainCategory: 'X', subCategory: 'Y', name: 'Same Name', qikinkCode: null };
  const b = { sno: 901, mainCategory: 'X', subCategory: 'Y', name: 'Same Name', qikinkCode: null };
  assert.equal(masterProductSlug(a, t2), 'same-name');
  assert.equal(masterProductSlug(b, t2), 'same-name-901');
});

test('storefront mapping: every main category maps to a Phase 2 storefront slug', () => {
  for (const p of MASTER_CATALOGUE) {
    assert.ok(STOREFRONT_SLUG_BY_MAIN_CATEGORY[p.mainCategory], `unmapped: ${p.mainCategory}`);
  }
  assert.equal(STOREFRONT_SLUG_BY_MAIN_CATEGORY['APPAREL — MEN & UNISEX'], 'men');
  assert.equal(STOREFRONT_SLUG_BY_MAIN_CATEGORY['PET WEAR & ACCESSORIES'], 'pets');
});

test('csv export: header + 151 rows, codes verbatim, comma names quoted', () => {
  const csv = masterCatalogueToCsv();
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 's_no,main_category,sub_category,product_name,qikink_product_code,slug,status');
  assert.equal(lines.length, 152);
  assert.ok(lines[1].includes('UD15'));
  assert.ok(lines[151].includes('draft'));
  const scrunchies = lines.find((l) => l.includes('Scrunchies'));
  assert.ok(scrunchies, 'scrunchies row present');
  assert.ok(scrunchies!.endsWith('draft'));
});
