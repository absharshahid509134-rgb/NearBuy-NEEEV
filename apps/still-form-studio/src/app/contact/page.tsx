'use client';

import { useState } from 'react';

const TOPICS = [
  { value: 'general', label: 'General question' },
  { value: 'order', label: 'An order (please include your SF- code)' },
  { value: 'sizing', label: 'Sizing & materials' },
  { value: 'returns', label: 'Returns & refunds' },
  { value: 'wholesale', label: 'Wholesale / collaborations' },
  { value: 'newsletter', label: 'Join the mailing list' },
];

export default function ContactPage() {
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    setBusy(false);
    if (res?.ok) {
      setStatus({ tone: 'ok', text: 'Thank you — your message is with us. We usually reply within 1–2 business days.' });
      e.currentTarget.reset();
    } else {
      setStatus({ tone: 'error', text: body?.error || 'Something went wrong. Please email hello@stillform.studio.' });
    }
  }

  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Contact Us</h1>
        <p className="lede">
          Questions about an order, a size, or a collaboration? Write below or email{' '}
          <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> — a human replies within 1–2 business days.
        </p>
      </header>
      <form className="form-narrow" onSubmit={onSubmit}>
        <label>
          Your name<span className="req"> *</span>
          <input name="name" required autoComplete="name" />
        </label>
        <label>
          Email<span className="req"> *</span>
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Topic
          <select name="topic" defaultValue="general">
            {TOPICS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
        <label>
          Message<span className="req"> *</span>
          <textarea name="message" required rows={6} placeholder="Tell us everything — order code included, if you have one." />
        </label>
        {status && (
          <p className={`notice${status.tone === 'error' ? ' error' : ''}`} role="status">{status.text}</p>
        )}
        <p style={{ marginTop: 24 }}>
          <button className="btn" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send Message'}</button>
        </p>
      </form>
    </div>
  );
}
