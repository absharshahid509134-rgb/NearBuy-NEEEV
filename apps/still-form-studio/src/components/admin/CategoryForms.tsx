'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Small create/toggle/delete forms for the categories page. ADMIN-only API. */
export function CategoryForms({
  categories,
}: {
  categories: { id: string; name: string; slug: string; isActive: boolean; productCount: number }[];
}) {
  const router = useRouter();
  const [catName, setCatName] = useState('');
  const [subName, setSubName] = useState('');
  const [subCategoryId, setSubCategoryId] = useState(categories[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(url: string, method: string, body?: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Request failed.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="form-grid">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void call('/api/admin/categories', 'POST', { name: catName }).then(() => setCatName(''));
          }}
        >
          <label>New main category name
            <input value={catName} onChange={(e) => setCatName(e.target.value)} required placeholder="e.g. APPS — NEW RANGE" />
          </label>
          <button className="btn btn--sm" type="submit" disabled={busy || !catName.trim()}>Create category</button>
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void call('/api/admin/subcategories', 'POST', { categoryId: subCategoryId, name: subName }).then(() => setSubName(''));
          }}
        >
          <label>New subcategory under
            <select value={subCategoryId} onChange={(e) => setSubCategoryId(e.target.value)} required>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label>Subcategory name
            <input value={subName} onChange={(e) => setSubName(e.target.value)} required placeholder="e.g. Everyday & Core T-Shirts" />
          </label>
          <button className="btn btn--outline btn--sm" type="submit" disabled={busy || !subName.trim() || !subCategoryId}>
            Create subcategory
          </button>
        </form>
      </div>

      <table>
        <thead><tr><th>Main category</th><th>Slug</th><th>Products</th><th>Active</th><th></th></tr></thead>
        <tbody>
          {categories.map((c) => (
            <tr key={c.id}>
              <td><strong>{c.name}</strong></td>
              <td><code>{c.slug}</code></td>
              <td>{c.productCount}</td>
              <td>{c.isActive ? 'Yes' : 'No'}</td>
              <td>
                <span className="admin-row-actions">
                  <button
                    className="btn btn--outline btn--sm"
                    type="button"
                    disabled={busy}
                    onClick={() => void call(`/api/admin/categories/${c.id}`, 'PATCH', { isActive: !c.isActive })}
                  >
                    {c.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    className="btn btn--text btn--sm"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Delete category "${c.name}"? This also removes its subcategories.`)) {
                        void call(`/api/admin/categories/${c.id}`, 'DELETE');
                      }
                    }}
                  >
                    Delete
                  </button>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
