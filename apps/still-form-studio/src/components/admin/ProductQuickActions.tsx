'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

/** Row actions on the admin product list: edit, publish/unpublish, archive. */
export function ProductQuickActions({
  id,
  name,
  status,
  isActive,
}: {
  id: string;
  name: string;
  status: string;
  isActive: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(body: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="admin-row-actions">
      <Link className="btn btn--outline btn--sm" href={`/admin/products/${id}/edit`}>
        Edit
      </Link>
      {status !== 'PUBLISHED' ? (
        <button className="btn btn--sm" type="button" disabled={busy} onClick={() => void act({ status: 'PUBLISHED', isActive: true })}>
          Publish
        </button>
      ) : (
        <button
          className="btn btn--outline btn--sm"
          type="button"
          disabled={busy}
          onClick={() => void act({ status: 'DRAFT' }, `Unpublish "${name}"? It will disappear from the storefront.`)}
        >
          Unpublish
        </button>
      )}
      {status !== 'ARCHIVED' && (
        <button
          className="btn btn--text btn--sm"
          type="button"
          disabled={busy}
          onClick={() => void act({ status: 'ARCHIVED', isActive: false }, `Archive "${name}"? Orders history is preserved.`)}
        >
          Archive
        </button>
      )}
      {error && <span className="field-error" role="alert">{error}</span>}
      {!isActive && status === 'PUBLISHED' && <span className="muted" style={{ fontSize: 12 }}>(hidden)</span>}
    </span>
  );
}
