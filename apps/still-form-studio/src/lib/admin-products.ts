/**
 * Admin product payload validation (Phase 9) — pure, shared by the create
 * and update APIs. Money arrives as integer paise (the form converts INR
 * via parseINRToPaise); anything non-integer is rejected, never rounded.
 * Supplier SKUs and Qikink codes are preserved verbatim (trim only).
 */
import { CATEGORIES } from './catalogue';
import { AVAILABILITY_STATUSES, PRODUCT_STATUSES } from './admin-utils';
import { slugify } from './master-catalogue';

export interface AdminVariantInput {
  id?: string;
  sku: string;
  supplierSku: string;
  size: string | null;
  color: string | null;
  pricePaise: number | null;
  compareAtPaise: number | null;
  inventoryQty: number | null;
  availability: string;
  isActive: boolean;
  attributes: Record<string, string>;
  imageUrl: string | null;
}

export interface AdminProductInput {
  name: string;
  slug: string;
  description: string | null;
  category: string;
  categoryRefId: string | null;
  subcategoryRefId: string | null;
  supplierName: string;
  qikinkProductCode: string | null;
  status: string;
  isActive: boolean;
  tags: string[];
  images: string[];
  attributes: Record<string, string>;
  variants: AdminVariantInput[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const trimMax = (v: unknown, max: number): string => str(v).trim().slice(0, max);
const intOrNull = (v: unknown): number | null | 'INVALID' => {
  if (v === null || v === undefined || v === '') return null;
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 'INVALID';
};
const isHttpUrl = (v: string): boolean => {
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

function parseAttributes(raw: unknown, errors: string[], ctx: string): Record<string, string> {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    errors.push(`${ctx}: attributes must be an object`);
    return {};
  }
  const out: Record<string, string> = {};
  const entries = Object.entries(raw as Record<string, unknown>);
  if (entries.length > 30) errors.push(`${ctx}: at most 30 attributes`);
  for (const [k, v] of entries) {
    const key = k.trim().slice(0, 60);
    if (!key) continue;
    out[key] = str(v).trim().slice(0, 500);
  }
  return out;
}

export function validateProductPayload(body: Record<string, unknown>): { value?: AdminProductInput; errors: string[] } {
  const errors: string[] = [];

  const name = trimMax(body.name, 200);
  if (!name) errors.push('Product name is required.');

  let slug = trimMax(body.slug, 120).toLowerCase();
  if (!slug && name) slug = slugify(name);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) errors.push('Slug must be lowercase letters, numbers and hyphens.');

  const category = trimMax(body.category, 40);
  if (!CATEGORIES.some((c) => c.slug === category)) errors.push('Storefront category is required.');

  const status = str(body.status).trim().toUpperCase() || 'DRAFT';
  if (!(PRODUCT_STATUSES as readonly string[]).includes(status)) errors.push('Status must be DRAFT, PUBLISHED or ARCHIVED.');

  const qikinkRaw = trimMax(body.qikinkProductCode, 64);
  const imagesRaw = Array.isArray(body.images) ? body.images : [];
  const images: string[] = [];
  for (const img of imagesRaw.slice(0, 20)) {
    const u = str(img).trim();
    if (!u) continue;
    if (!isHttpUrl(u)) errors.push(`Invalid image URL: ${u.slice(0, 80)}`);
    else images.push(u);
  }

  const tags = (Array.isArray(body.tags) ? body.tags : [])
    .map((t) => str(t).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 30);

  const variants: AdminVariantInput[] = [];
  const seenSku = new Set<string>();
  const seenSupplier = new Set<string>();
  const rawVariants = Array.isArray(body.variants) ? body.variants : [];
  rawVariants.forEach((raw, i) => {
    if (typeof raw !== 'object' || raw === null) return;
    const r = raw as Record<string, unknown>;
    const sku = trimMax(r.sku, 120);
    const supplierSku = trimMax(r.supplierSku, 200);
    if (!sku && !supplierSku) return; // blank editor row — ignored
    const ctx = `Variant ${i + 1}`;
    if (!sku) errors.push(`${ctx}: SKU is required.`);
    if (!supplierSku) errors.push(`${ctx}: supplier SKU is required (preserved verbatim).`);
    if (sku && seenSku.has(sku)) errors.push(`${ctx}: duplicate SKU "${sku}".`);
    if (supplierSku && seenSupplier.has(supplierSku)) errors.push(`${ctx}: duplicate supplier SKU "${supplierSku}".`);
    if (sku) seenSku.add(sku);
    if (supplierSku) seenSupplier.add(supplierSku);

    const pricePaise = intOrNull(r.pricePaise);
    const compareAtPaise = intOrNull(r.compareAtPaise);
    const inventoryQty = intOrNull(r.inventoryQty);
    if (pricePaise === 'INVALID') errors.push(`${ctx}: price must be a whole-rupee/paise amount.`);
    if (compareAtPaise === 'INVALID') errors.push(`${ctx}: compare-at price is invalid.`);
    if (inventoryQty === 'INVALID') errors.push(`${ctx}: inventory must be a whole number.`);

    const availability = str(r.availability).trim().toUpperCase() || 'UNKNOWN';
    if (!(AVAILABILITY_STATUSES as readonly string[]).includes(availability)) errors.push(`${ctx}: invalid availability.`);

    const imageUrl = trimMax(r.imageUrl, 2000);
    if (imageUrl && !isHttpUrl(imageUrl)) errors.push(`${ctx}: variant image URL is invalid.`);

    variants.push({
      id: trimMax(r.id, 60) || undefined,
      sku,
      supplierSku,
      size: trimMax(r.size, 80) || null,
      color: trimMax(r.color, 80) || null,
      pricePaise: pricePaise === 'INVALID' ? null : pricePaise,
      compareAtPaise: compareAtPaise === 'INVALID' ? null : compareAtPaise,
      inventoryQty: inventoryQty === 'INVALID' ? null : inventoryQty,
      availability,
      isActive: r.isActive !== false,
      attributes: parseAttributes(r.attributes, errors, ctx),
      imageUrl: imageUrl || null,
    });
  });

  if (errors.length > 0) return { errors };

  return {
    value: {
      name,
      slug,
      description: trimMax(body.description, 5000) || null,
      category,
      categoryRefId: trimMax(body.categoryRefId, 60) || null,
      subcategoryRefId: trimMax(body.subcategoryRefId, 60) || null,
      supplierName: trimMax(body.supplierName, 80) || 'Qikink',
      qikinkProductCode: qikinkRaw || null,
      status,
      isActive: body.isActive !== false,
      tags,
      images,
      attributes: parseAttributes(body.attributes, errors, 'Product'),
      variants,
    },
    errors,
  };
}
