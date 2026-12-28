import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'FAQ', description: 'Still Form Studio — shipping, returns, sizing and print-on-demand questions answered.' };

const FAQS: { q: string; a: React.ReactNode }[] = [
  {
    q: 'How long will my order take?',
    a: <>Because every piece is printed to order, please allow <strong>5–7 business days for printing</strong>, plus 2–4 business days for delivery anywhere in India. Remote pincodes may take a little longer. You can follow printing and dispatch on the <Link href="/track">tracking page</Link>.</>,
  },
  {
    q: 'Is shipping free?',
    a: <>Shipping is a flat ₹79, and <strong>free on orders over ₹999</strong>. Prices shown on product pages include taxes (MRP).</>,
  },
  {
    q: 'How do returns work for printed-to-order pieces?',
    a: <>Since each piece is made for you, we cannot restock change-of-mind returns. But if your order arrives <strong>damaged, misprinted, or simply wrong</strong>, we will reprint or refund it in full — just write to us within 14 days with a photo. Full details in our <Link href="/policies/returns">Return &amp; Refund Policy</Link>.</>,
  },
  {
    q: 'How long do refunds take?',
    a: <>Once a return is approved, refunds go back to your original payment method within <strong>5–7 business days</strong> of us receiving the item (or confirming the issue from photographs, for print defects).</>,
  },
  {
    q: 'How do sizes run?',
    a: <>Our tees and sweatshirts follow standard Indian ready-to-wear sizing. If you are between sizes, size up for a relaxed fit. Each product page lists the variants available; for garment measurements, write to us at <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> and we will happily share the chart.</>,
  },
  {
    q: 'Will the print crack or fade?',
    a: <>Our prints are made with quality inks on soft-hand bases. To keep them quiet and true: wash inside-out in cold water, avoid tumble-drying on high heat, and dry away from direct sun.</>,
  },
  {
    q: 'Can I change or cancel my order?',
    a: <>Orders go to print quickly, so please write to us as soon as possible at <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> with your order code (SF-…). If printing has not begun, we will happily adjust or cancel it.</>,
  },
  {
    q: 'Do you ship outside India?',
    a: <>Not yet — we currently ship within India only. If you would like international shipping, write to us and we will note your interest as we plan ahead.</>,
  },
  {
    q: 'How do I track my order?',
    a: <>Use the <Link href="/track">Track Order</Link> page with your order code and checkout email. You will see each step — payment, printing, dispatch and delivery.</>,
  },
  {
    q: 'Still have a question?',
    a: <>Write to <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> or use the <Link href="/contact">contact page</Link>. A human (usually within 1–2 business days) will reply.</>,
  },
];

export default function FaqPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <span className="eyebrow">Help</span>
        <h1>Frequently Asked Questions</h1>
        <p className="lede">Everything about ordering, printing timelines, shipping and returns — in plain language.</p>
      </header>
      <div className="faq prose" style={{ maxWidth: 820 }}>
        {FAQS.map((faq) => (
          <details key={faq.q}>
            <summary>{faq.q}</summary>
            <div className="faq__a">{faq.a}</div>
          </details>
        ))}
      </div>
      <p style={{ marginTop: 32 }} className="muted">
        More detail: <Link href="/policies/shipping">Shipping Policy</Link> ·{' '}
        <Link href="/policies/returns">Return &amp; Refund Policy</Link> · <Link href="/contact">Contact us</Link>
      </p>
    </div>
  );
}
