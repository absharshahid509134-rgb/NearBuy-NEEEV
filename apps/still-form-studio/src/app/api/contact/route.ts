import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/catalogue';

/**
 * Contact / newsletter intake.
 * With a database: stored as an AuditLog entry (admin-visible) and acknowledged.
 * Without: honest 503 directing the visitor to email — never fakes a send.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string).trim() : '');
  const name = str('name');
  const email = str('email').toLowerCase();
  const topic = str('topic') || 'general';
  const message = str('message');

  if (!name) return NextResponse.json({ error: 'Please tell us your name.' }, { status: 422 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 422 });
  if (topic !== 'newsletter' && message.length < 10) {
    return NextResponse.json({ error: 'Please write a few words so we can help.' }, { status: 422 });
  }
  if (message.length > 2000) return NextResponse.json({ error: 'That message is too long — please keep it under 2000 characters.' }, { status: 422 });

  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Our message inbox opens at launch. For now, please write to hello@stillform.studio — we reply within 1–2 business days.' },
      { status: 503 },
    );
  }

  try {
    const { prisma } = await import('@/lib/prisma');
    await prisma.auditLog.create({
      data: { actor: email, action: topic === 'newsletter' ? 'NEWSLETTER_SIGNUP' : 'CONTACT_MESSAGE', meta: { name, topic, message } },
    });
  } catch {
    return NextResponse.json(
      { error: 'We could not store that just now. Please write to hello@stillform.studio instead.' },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true });
}
