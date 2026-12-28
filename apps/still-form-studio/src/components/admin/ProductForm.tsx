'use client';

/**
 * Admin product editor (Phase 9): details, categories, prices/discounts,
 * sizes/colours/variants with SKUs, Qikink mapping, availability, images
 * (URL list — no object storage is configured yet) and attributes.
 * The server re-validates everything and remains the pricing authority;
 * this form only collects values (INR converted to integer paise here).
 */
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatINR, parseINRToPaise } from '@/lib/money';

export interface ProductCategoryOption {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

export interface ProductVariantFormValue {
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
  orderItemCount?: number;
}

export interface ProductFormInitial {
  id?: string;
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
  variants: ProductVariantFormValue[];
}

const EMPTY_VARIANT = (): ProductVariantFormValue => ({
  sku: '', supplierSku: '', size: null, color: null,
  pricePaise: null, compareAtPaise: null, inventoryQty: null,
  availability: 'UNKNOWN', isActive: true, attributes: {}, imageUrl: null,
});

const paiseToInrInput = (paise: number | null | undefined) => (paise == null ? '' : String(paise / 100));

function parseKeyValueText(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const idx = line.indexOf('=');
    if (idx === -1) continue;
    const k = line.slice(0, idx).trim();
    if (k) out[k] = line.slice(idx + 1).trim();
  }
  return out;
}
const toKeyValueText = (attrs: Record<string, string>) =>
  Object.entries(attrs).map(([k, v]) => `${k}=${v}`).join('\n');

interface VariantRow extends ProductVariantFormValue {
  priceInr: string;
  compareInr: string;
  inventoryText: string;
  attributesText: string;
  imageUrlText: string;
}

const toRow = (v: ProductVariantFormValue): VariantRow => ({
  ...v,
  priceInr: paiseToInrInput(v.pricePaise),
  compareInr: paiseToInrInput(v.compareAtPaise),
  inventoryText: v.inventoryQty == null ? '' : String(v.inventoryQty),
  attributesText: toKeyValueText(v.attributes),
  imageUrlText: v.imageUrl ?? '',
});

export function ProductForm({
  initial,
  categories,
  storefrontCategories,
}: {
  initial: ProductFormInitial;
  categories: ProductCategoryOption[];
  storefrontCategories: { slug: string; name: string }[];
}) {
  const router = useRouter();
  const isNew = !initial.id;
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [description, setDescription] = useState(initial.description ?? '');
  const [category, setCategory] = useState(initial.category);
  const [categoryRefId, setCategoryRefId] = useState(initial.categoryRefId ?? '');
  const [subcategoryRefId, setSubcategoryRefId] = useState(initial.subcategoryRefId ?? '');
  const [supplierName, setSupplierName] = useState(initial.supplierName || 'Qikink');
  const [qikinkProductCode, setQikinkProductCode] = useState(initial.qikinkProductCode ?? '');
  const [status, setStatus] = useState(initial.status || 'DRAFT');
  const [isActive, setIsActive] = useState(initial.isActive);
  const [tagsText, setTagsText] = useState(initial.tags.join(', '));
  const [imagesText, setImagesText] = useState(initial.images.join('\n'));
  const [attributesText, setAttributesText] = useState(toKeyValueText(initial.attributes));
  const [rows, setRows] = useState<VariantRow[]>(() => (initial.variants.length ? initial.variants.map(toRow) : [toRow(EMPTY_VARIANT())]));
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const subcategories = useMemo(
    () => categories.find((c) => c.id === categoryRefId)?.subcategories ?? [],
    [categories, categoryRefId],
  );

  function updateRow(idx: number, patch: Partial<VariantRow>) {
    setRows((rs) => rs.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    const localErrors: string[] = [];
    const variants: ProductVariantFormValue[] = [];
    rows.forEach((r, i) => {
      if (!r.sku.trim() && !r.supplierSku.trim()) return;
      let pricePaise: number | null = null;
      let compareAtPaise: number | null = null;
      try { if (r.priceInr.trim()) pricePaise = parseINRToPaise(r.priceInr); } catch { localErrors.push(`Variant ${i + 1}: price is not a valid INR amount.`); }
      try { if (r.compareInr.trim()) compareAtPaise = parseINRToPaise(r.compareInr); } catch { localErrors.push(`Variant ${i + 1}: compare-at price is not a valid INR amount.`); }
      const inv = r.inventoryText.trim() ? Number(r.inventoryText) : null;
      if (inv != null && (!Number.isInteger(inv) || inv < 0)) localErrors.push(`Variant ${i + 1}: inventory must be a whole number.`);
      variants.push({
        ...(r.id ? { id: r.id } : {}),
        sku: r.sku.trim(), supplierSku: r.supplierSku.trim(),
        size: r.size?.trim() || null, color: r.color?.trim() || null,
        pricePaise, compareAtPaise,
        inventoryQty: inv != null && Number.isInteger(inv) && inv >= 0 ? inv : null,
        availability: r.availability, isActive: r.isActive,
        attributes: parseKeyValueText(r.attributesText),
        imageUrl: r.imageUrlText.trim() || null,
      });
    });
    if (localErrors.length) { setErrors(localErrors); return; }

    const payload = {
      name: name.trim(), slug: slug.trim(), description: description.trim() || null,
      category, categoryRefId: categoryRefId || null, subcategoryRefId: subcategoryRefId || null,
      supplierName: supplierName.trim() || 'Qikink',
      qikinkProductCode: qikinkProductCode.trim() || null,
      status, isActive,
      tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      images: imagesText.split('\n').map((u) => u.trim()).filter(Boolean),
      attributes: parseKeyValueText(attributesText),
      variants,
    };

    setBusy(true);
    try {
      const res = await fetch(isNew ? '/api/admin/products' : `/api/admin/products/${encodeURIComponent(initial.id!)}`, {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; errors?: string[] };
      if (!res.ok) {
        setErrors(data.errors?.length ? data.errors : [data.error || 'Could not save the product.']);
        return;
      }
      router.push('/admin/products');
      router.refresh();
    } catch {
      setErrors(['Network error while saving. Please try again.']);
    } finally {
      setBusy(false);
    }
  }

  async function dangerAction(kind: 'archive' | 'delete') {
    if (!initial.id) return;
    const label = kind === 'archive' ? 'Archive this product? It leaves the storefront; order history is preserved.' : 'Permanently delete this product? This cannot be undone (products with orders cannot be hard-deleted).';
    if (!window.confirm(label)) return;
    setBusy(true);
    setErrors([]);
    try {
      const res = kind === 'archive'
        ? await fetch(`/api/admin/products/${encodeURIComponent(initial.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'ARCHIVED', isActive: false }) })
        : await fetch(`/api/admin/products/${encodeURIComponent(initial.id)}?hard=1`, { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) { setErrors([data.error || 'Action failed.']); return; }
      router.push('/admin/products');
      router.refresh();
    } catch {
      setErrors(['Network error. Please try again.']);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {errors.map((err, i) => (
        <p className="notice error" role="alert" key={`${err}-${i}`}>{err}</p>
      ))}

      <section className="checkout-section">
        <h2>Product details</h2>
        <div className="form-grid">
          <label>Name<span className="req"> *</span>
            <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="e.g. The Essential Tee" />
          </label>
          <label>Slug
            <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="auto-derived from name when blank" />
          </label>
        </div>
        <label>Description
          <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Shown on the product page. Leave blank until supplied — never invent details." />
        </label>
        <div className="form-grid">
          <label>Storefront category<span className="req"> *</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} required>
              <option value="">Select…</option>
              {storefrontCategories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          <label>Supplier
            <input value={supplierName} onChange={(e) => setSupplierName(e.target.value)} />
          </label>
        </div>
        <div className="form-grid">
          <label>Main category (catalogue)
            <select value={categoryRefId} onChange={(e) => { setCategoryRefId(e.target.value); setSubcategoryRefId(''); }}>
              <option value="">None</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Subcategory
            <select value={subcategoryRefId} onChange={(e) => setSubcategoryRefId(e.target.value)} disabled={!categoryRefId}>
              <option value="">None</option>
              {subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>
        <div className="form-grid">
          <label>Qikink product code
            <input value={qikinkProductCode} onChange={(e) => setQikinkProductCode(e.target.value)} placeholder="verbatim when supplied, blank otherwise" />
          </label>
          <label>Tags (comma separated)
            <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
          </label>
        </div>
        <div className="form-grid">
          <label>Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="DRAFT">Draft (not on storefront)</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active (visible when published)
          </label>
        </div>
        <label>Product attributes (one per line: key=value — e.g. material=cotton)
          <textarea rows={3} value={attributesText} onChange={(e) => setAttributesText(e.target.value)} />
        </label>
        <label>Product image URLs (one per line, first is primary)
          <textarea rows={3} value={imagesText} onChange={(e) => setImagesText(e.target.value)} placeholder="https://… (paste hosted image URLs — upload storage is not configured yet)" />
        </label>
      </section>

      <section className="checkout-section">
        <h2>Variants</h2>
        <p className="muted" style={{ fontSize: 13 }}>
          One row per real supplier combination. SKU + supplier SKU are required per row; blank rows are ignored.
          Sizes/colours/attributes here drive the storefront selectors — only real combinations can be bought.
        </p>
        {rows.map((r, idx) => (
          <div className="variant-editor-row" key={`${r.id ?? 'new'}-${idx}`}>
            <div className="form-grid">
              <label>SKU<span className="req"> *</span>
                <input value={r.sku} onChange={(e) => updateRow(idx, { sku: e.target.value })} placeholder="ours, unique" />
              </label>
              <label>Supplier SKU<span className="req"> *</span>
                <input value={r.supplierSku} onChange={(e) => updateRow(idx, { supplierSku: e.target.value })} placeholder="verbatim from supplier" />
              </label>
            </div>
            <div className="form-grid">
              <label>Size
                <input value={r.size ?? ''} onChange={(e) => updateRow(idx, { size: e.target.value || null })} placeholder="M, 320 ml, A5…" />
              </label>
              <label>Colour
                <input value={r.color ?? ''} onChange={(e) => updateRow(idx, { color: e.target.value || null })} placeholder="Ivory, Charcoal…" />
              </label>
            </div>
            <div className="form-grid">
              <label>Price (₹)
                <input value={r.priceInr} onChange={(e) => updateRow(idx, { priceInr: e.target.value })} inputMode="decimal" placeholder="799" />
              </label>
              <label>Compare-at (₹, for discounts)
                <input value={r.compareInr} onChange={(e) => updateRow(idx, { compareInr: e.target.value })} inputMode="decimal" placeholder="999" />
              </label>
            </div>
            <div className="form-grid">
              <label>Inventory (blank = not tracked)
                <input value={r.inventoryText} onChange={(e) => updateRow(idx, { inventoryText: e.target.value })} inputMode="numeric" />
              </label>
              <label>Availability
                <select value={r.availability} onChange={(e) => updateRow(idx, { availability: e.target.value })}>
                  <option value="UNKNOWN">Unknown (made to order)</option>
                  <option value="IN_STOCK">In stock</option>
                  <option value="OUT_OF_STOCK">Out of stock</option>
                  <option value="PREORDER">Preorder</option>
                </select>
              </label>
            </div>
            <label>Variant attributes (key=value per line — capacity=320ml, compatibility=iPhone 15…)
              <textarea rows={2} value={r.attributesText} onChange={(e) => updateRow(idx, { attributesText: e.target.value })} />
            </label>
            <div className="form-grid">
              <label>Variant image URL
                <input value={r.imageUrlText} onChange={(e) => updateRow(idx, { imageUrlText: e.target.value })} placeholder="https://…" />
              </label>
              <label className="admin-check">
                <input type="checkbox" checked={r.isActive} onChange={(e) => updateRow(idx, { isActive: e.target.checked })} />
                Variant active
                {r.id && r.pricePaise != null ? <span className="muted"> · {formatINR(r.pricePaise)}</span> : null}
                {r.orderItemCount ? <span className="muted"> · {r.orderItemCount} order(s) — will deactivate, not delete, if removed</span> : null}
              </label>
            </div>
            <button className="btn btn--text btn--sm" type="button" onClick={() => setRows((rs) => rs.filter((_, i) => i !== idx))}>
              Remove this variant row
            </button>
          </div>
        ))}
        <p style={{ marginTop: 12 }}>
          <button className="btn btn--outline btn--sm" type="button" onClick={() => setRows((rs) => [...rs, toRow(EMPTY_VARIANT())])}>
            + Add variant
          </button>
        </p>
      </section>

      <p>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : isNew ? 'Create product' : 'Save changes'}
        </button>{' '}
        <a className="btn btn--outline" href="/admin/products">Cancel</a>
      </p>

      {!isNew && (
        <section className="checkout-section admin-danger" aria-label="Danger zone">
          <h2>Danger zone</h2>
          <p className="muted" style={{ fontSize: 14 }}>
            Archiving is reversible and preserves order history. Permanent deletion is only possible before the
            product has any orders.
          </p>
          <div className="admin-danger__actions">
            <button className="btn btn--outline" type="button" disabled={busy} onClick={() => void dangerAction('archive')}>
              Archive product
            </button>
            <button className="btn btn--outline admin-danger-btn" type="button" disabled={busy} onClick={() => void dangerAction('delete')}>
              Delete permanently
            </button>
          </div>
        </section>
      )}
    </form>
  );
}
