/**
 * Catalogue CSV parser — the format the owner will upload.
 *
 * Expected header (exact names, any order tolerated, extra columns ignored):
 *   product_slug,product_name,variant_sku,supplier_sku,size,color,price_inr,compare_at_inr,active
 *
 * Rules enforced here (single source of truth, shared by importer + tests):
 *  - supplier_sku is REQUIRED and preserved verbatim (trimmed only);
 *  - variant_sku and supplier_sku are unique across the file;
 *  - price_inr parses via parseINRToPaise; compare_at_inr optional;
 *  - active: 1/true/yes (default true), 0/false/no.
 * One product_slug may repeat across sizes/colours (its variants).
 */
import { parseINRToPaise } from './money';

export interface CatalogueCsvRow {
  line: number;
  productSlug: string;
  productName: string;
  variantSku: string;
  supplierSku: string;
  size: string | null;
  color: string | null;
  pricePaise: number;
  compareAtPaise: number | null;
  isActive: boolean;
}

export interface CsvParseResult {
  rows: CatalogueCsvRow[];
  errors: string[];
}

const REQUIRED = ['product_slug', 'product_name', 'variant_sku', 'supplier_sku', 'price_inr'] as const;

/** Minimal RFC-4180-ish parser: quoted fields, embedded commas/quotes/newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else field += ch;
  }
  if (inQuotes) throw new Error('CSV ends inside a quoted field');
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export function parseCatalogueCsv(text: string): CsvParseResult {
  const errors: string[] = [];
  const rows: CatalogueCsvRow[] = [];
  let table: string[][];
  try {
    table = parseCsv(text);
  } catch (e) {
    return { rows, errors: [(e as Error).message] };
  }
  if (table.length === 0) return { rows, errors: ['CSV is empty'] };

  const header = table[0].map((h) => h.trim().toLowerCase());
  const col = new Map<string, number>();
  header.forEach((h, i) => col.set(h, i));
  for (const name of REQUIRED) {
    if (!col.has(name)) errors.push(`Missing required column: ${name}`);
  }
  if (errors.length > 0) return { rows, errors };

  const get = (cells: string[], name: string) => (cells[col.get(name)!] ?? '').trim();
  const seenVariantSku = new Map<string, number>();
  const seenSupplierSku = new Map<string, number>();

  for (let r = 1; r < table.length; r++) {
    const cells = table[r];
    const line = r + 1;
    const fail = (msg: string) => errors.push(`Line ${line}: ${msg}`);

    const productSlug = get(cells, 'product_slug');
    const productName = get(cells, 'product_name');
    const variantSku = get(cells, 'variant_sku');
    const supplierSku = get(cells, 'supplier_sku');
    if (!productSlug) fail('product_slug is required');
    if (!productName) fail('product_name is required');
    if (!variantSku) fail('variant_sku is required');
    if (!supplierSku) fail('supplier_sku is required (preserved verbatim from supplier catalogue)');
    if (variantSku && seenVariantSku.has(variantSku)) fail(`duplicate variant_sku "${variantSku}" (first on line ${seenVariantSku.get(variantSku)})`);
    if (supplierSku && seenSupplierSku.has(supplierSku)) fail(`duplicate supplier_sku "${supplierSku}" (first on line ${seenSupplierSku.get(supplierSku)})`);
    if (variantSku) seenVariantSku.set(variantSku, line);
    if (supplierSku) seenSupplierSku.set(supplierSku, line);

    let pricePaise = NaN;
    try { pricePaise = parseINRToPaise(get(cells, 'price_inr')); } catch { fail(`price_inr is not a valid amount: "${get(cells, 'price_inr')}"`); }

    let compareAtPaise: number | null = null;
    const compareRaw = col.has('compare_at_inr') ? get(cells, 'compare_at_inr') : '';
    if (compareRaw) {
      try { compareAtPaise = parseINRToPaise(compareRaw); } catch { fail(`compare_at_inr is not a valid amount: "${compareRaw}"`); }
    }

    const activeRaw = (col.has('active') ? get(cells, 'active') : '').toLowerCase();
    const isActive = !['0', 'false', 'no'].includes(activeRaw);

    if (productSlug && productName && variantSku && supplierSku && Number.isInteger(pricePaise)) {
      rows.push({
        line,
        productSlug,
        productName,
        variantSku,
        supplierSku,
        size: col.has('size') && get(cells, 'size') ? get(cells, 'size') : null,
        color: col.has('color') && get(cells, 'color') ? get(cells, 'color') : null,
        pricePaise,
        compareAtPaise,
        isActive,
      });
    }
  }
  return { rows, errors };
}
