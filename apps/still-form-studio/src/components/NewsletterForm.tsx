'use client';

import { useState } from 'react';

export function NewsletterForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const email = String(new FormData(e.currentTarget).get('email') ?? '');
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Newsletter subscriber', email, topic: 'newsletter', message: 'Please add me to the Still Form Studio list.' }),
    }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) setMessage('Thank you — you are on the list.');
    else setMessage(body?.error || 'Could not subscribe right now. Please write to hello@stillform.studio.');
  }

  return (
    <div className="newsletter">
      <p>Occasional notes on new forms — no noise, truly.</p>
      <form onSubmit={onSubmit} className="newsletter__row">
        <label className="sr-only" htmlFor="newsletter-email" style={{ position: 'absolute', left: '-9999px' }}>Email address</label>
        <input id="newsletter-email" name="email" type="email" required placeholder="Email address" autoComplete="email" />
        <button type="submit" disabled={busy}>{busy ? '…' : 'Subscribe'}</button>
      </form>
      {message && <p className="newsletter__msg" role="status">{message}</p>}
    </div>
  );
}
