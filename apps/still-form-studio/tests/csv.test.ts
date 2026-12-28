import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCatalogueCsv } from '../src/lib/csv';

const HEADER = 'product_slug,product_name,variant_sku,supplier_sku,size,color,price_inr,compare_at_inr,active\n';

test('csv: valid catalogue parses, supplier SKUs preserved verbatim', () => {
  const { rows, errors } = parseCatalogueCsv(
    HEADER +
    'still-form-tee,Still Form Tee,SF-TEE-M-WHT,QIK-TEE-240-M, M ,White,799,999,1\n' +
    'still-form-tee,Still Form Tee,SF-TEE-L-WHT,QIK-TEE-240-L,L,White,₹899.00,,true\n',
  );
  assert.deepEqual(errors, []);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].supplierSku, 'QIK-TEE-240-M');
  assert.equal(rows[0].size, 'M'); // trimmed
  assert.equal(rows[0].pricePaise, 799_00);
  assert.equal(rows[1].compareAtPaise, null);
  assert.equal(rows[1].isActive, true);
});

test('csv: quoted commas in names survive', () => {
  const { rows, errors } = parseCatalogueCsv(
    HEADER + 'mug,"Still Form Mug, Large",SF-MUG-OS,SUP-MUG-1,Onesize,,499,,\n',
  );
  assert.deepEqual(errors, []);
  assert.equal(rows[0].productName, 'Still Form Mug, Large');
});

test('csv: missing supplier_sku is a hard error (nothing silently skipped)', () => {
  const { rows, errors } = parseCatalogueCsv(
    HEADER + 'tee,Still Form Tee,SF-TEE-M,,M,White,799,,\n',
  );
  assert.equal(rows.length, 0);
  assert.ok(errors.some((e) => e.includes('supplier_sku is required')));
});

test('csv: duplicate variant and supplier SKUs are rejected', () => {
  const { errors } = parseCatalogueCsv(
    HEADER +
    'tee,Tee,SF-1,SUP-1,M,White,100,,\n' +
    'tee,Tee,SF-1,SUP-2,L,White,100,,\n' +
    'tee,Tee,SF-2,SUP-1,XL,White,100,,\n',
  );
  assert.ok(errors.some((e) => e.includes('duplicate variant_sku')));
  assert.ok(errors.some((e) => e.includes('duplicate supplier_sku')));
});

test('csv: bad price and missing required column are reported', () => {
  assert.ok(parseCatalogueCsv(HEADER + 'tee,Tee,SF-1,SUP-1,M,White,not-a-price,,\n')
    .errors.some((e) => e.includes('price_inr')));
  assert.ok(parseCatalogueCsv('product_slug,product_name\ntee,Tee\n')
    .errors.some((e) => e.includes('Missing required column')));
  assert.deepEqual(parseCatalogueCsv('').errors, ['CSV is empty']);
});

test('csv: active=0 marks the variant inactive', () => {
  const { rows } = parseCatalogueCsv(HEADER + 'tee,Tee,SF-1,SUP-1,M,White,100,,0\n');
  assert.equal(rows[0].isActive, false);
});
