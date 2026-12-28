'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function TrackPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!c) return;
    const qs = email.trim() ? `?email=${encodeURIComponent(email.trim())}` : '';
    router.push(`/orders/${encodeURIComponent(c)}${qs}`);
  }

  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Track Your Order</h1>
        <p className="lede">Enter the order code from your confirmation (it looks like SF-ABC123) and the email you ordered with.</p>
      </header>
      <form className="form-narrow" onSubmit={onSubmit}>
        <label>
          Order code<span className="req"> *</span>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required placeholder="SF-ABC123" autoComplete="off" />
        </label>
        <label>
          Email used at checkout<span className="req"> *</span>
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="email" />
        </label>
        <p style={{ marginTop: 24 }}><button className="btn" type="submit">Track Order</button></p>
      </form>
      <p className="muted" style={{ marginTop: 24 }}>
        Lost your code? Write to <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> and we will look it up for you.
      </p>
    </div>
  );
}
