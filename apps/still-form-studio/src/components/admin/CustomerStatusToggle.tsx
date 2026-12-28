'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Activate/deactivate a registered customer account (ADMIN only API). */
export function CustomerStatusToggle({ email, isActive }: { email: string; isActive: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/customers/${encodeURIComponent(email)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !isActive }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not update the account.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span>
      <button className="btn btn--outline btn--sm" type="button" disabled={busy} onClick={() => void toggle()}>
        {busy ? 'Saving…' : isActive ? 'Deactivate account' : 'Reactivate account'}
      </button>
      {error && <span className="field-error" role="alert">{error}</span>}
    </span>
  );
}
