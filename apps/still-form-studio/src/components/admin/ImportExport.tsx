'use client';

/**
 * Catalogue import/export console (Phase 9). Reads a CSV in the browser,
 * asks the server for a dry-run validation first, then optionally applies.
 * The server (parseCatalogueCsv) is the validator — supplier SKUs are
 * preserved verbatim and any error aborts the import untouched.
 */
import { useRef, useState } from 'react';

interface ImportResult {
  dryRun?: boolean;
  applied?: boolean;
  variantRows?: number;
  products?: number;
  errors?: string[];
  error?: string;
}

export function ImportExport() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState<'dry' | 'apply' | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    try {
      setCsvText(await file.text());
    } catch {
      setResult({ error: 'Could not read that file.' });
    }
  }

  async function run(apply: boolean) {
    if (!csvText.trim()) {
      setResult({ error: 'Choose a CSV file (or paste its contents) first.' });
      return;
    }
    setBusy(apply ? 'apply' : 'dry');
    setResult(null);
    try {
      const res = await fetch('/api/admin/catalogue/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv: csvText, apply }),
      });
      const data = (await res.json().catch(() => ({}))) as ImportResult;
      setResult(data);
    } catch {
      setResult({ error: 'Network error while contacting the server. Please try again.' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <section className="checkout-section">
        <h2>Import products from CSV</h2>
        <p className="muted" style={{ fontSize: 14 }}>
          Columns: <code>product_slug, product_name, variant_sku, supplier_sku, size, color, price_inr, compare_at_inr, active</code>.
          Supplier SKUs are preserved verbatim. Run a dry-run first — nothing is written until you apply.
          New products arrive as <strong>Draft</strong> for review before publishing.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          aria-label="Catalogue CSV file"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        {fileName && <p className="muted" style={{ fontSize: 13 }}>{fileName}</p>}
        <label>…or paste CSV contents
          <textarea rows={6} value={csvText} onChange={(e) => setCsvText(e.target.value)} placeholder="product_slug,product_name,variant_sku,supplier_sku,size,color,price_inr,compare_at_inr,active" />
        </label>
        <div className="admin-row-actions" style={{ marginTop: 12 }}>
          <button className="btn btn--outline" type="button" disabled={busy !== null} onClick={() => void run(false)}>
            {busy === 'dry' ? 'Validating…' : 'Dry-run validation'}
          </button>
          <button className="btn" type="button" disabled={busy !== null} onClick={() => void run(true)}>
            {busy === 'apply' ? 'Importing…' : 'Apply import'}
          </button>
        </div>

        {result && (
          <div style={{ marginTop: 16 }} role="status">
            {result.error && <p className="notice error">{result.error}</p>}
            {typeof result.variantRows === 'number' && (
              <p className="notice" role="status">
                {result.dryRun
                  ? `Dry-run: ${result.variantRows} valid variant row(s) across ${result.products} product(s). Nothing was written.`
                  : `Applied: ${result.variantRows} variant row(s) across ${result.products} product(s). Review drafts in Products before publishing.`}
              </p>
            )}
            {result.errors && result.errors.length > 0 && (
              <ul className="admin-plain-list">
                {result.errors.slice(0, 30).map((e) => <li key={e}>{e}</li>)}
                {result.errors.length > 30 && <li>…and {result.errors.length - 30} more.</li>}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="checkout-section">
        <h2>Export catalogue</h2>
        <p className="muted" style={{ fontSize: 14 }}>
          Downloads every database product + variant as CSV in the import format (prices in ₹ from stored paise),
          including status and Qikink code columns for reference.
        </p>
        <a className="btn btn--outline" href="/api/admin/catalogue/export">Download catalogue CSV</a>
      </section>
    </div>
  );
}
