'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const email = String(new FormData(e.currentTarget).get('email') ?? '');
    const password = String(new FormData(e.currentTarget).get('password') ?? '');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      router.push('/admin');
      router.refresh();
    } else if (res?.status === 429) {
      setError('Too many failed attempts — sign-in is temporarily locked. Please wait a few minutes and try again.');
    } else {
      setError('Sign-in failed. Check the email/password and try again.');
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <label>Email<input name="email" type="email" required autoComplete="username" /></label>
      <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
      {error && <p className="notice error" role="alert">{error}</p>}
      <p><button className="btn" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></p>
    </form>
  );
}
