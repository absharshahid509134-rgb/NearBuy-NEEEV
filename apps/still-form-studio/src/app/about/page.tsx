import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'About Us', description: 'Still Form Studio — print-on-demand clothing and lifestyle goods, made quietly in India.' };

export default function AboutPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <span className="eyebrow">About Still Form Studio</span>
        <h1>A quieter kind <em style={{ color: 'var(--accent)' }}>of statement.</em></h1>
        <p className="lede">
          Still Form Studio is an Indian print-on-demand label for clothing and lifestyle goods.
          We design a small number of calm, considered forms — and print each one only when
          someone asks for it.
        </p>
      </header>

      <div className="prose">
        <h2>Why “still”?</h2>
        <p>
          Most fashion moves fast and loudly: new drops every week, logos competing for attention,
          wardrobes filling faster than they are worn. We wanted the opposite rhythm. “Still” is our
          pace — unhurried design, a restrained palette of warm ivory, beige and charcoal, and
          pieces that sit quietly in a real life rather than performing in a feed.
        </p>
        <h2>Why print on demand?</h2>
        <p>
          Printing in bulk means guessing how many of each size to make — and warehousing the guesses
          that are wrong. By printing to order, we produce exactly what is asked for: no dead stock,
          no warehouse of unsold forms, and small careful runs from our print partners in India.
          The trade-off is patience: your piece takes a few extra days, because it begins when your order does.
        </p>
        <h2>What we make</h2>
        <ul>
          <li>Everyday clothing for men, women and kids — tees, sweatshirts and hoodies on soft bases.</li>
          <li>Accessories such as canvas totes and caps.</li>
          <li>Home &amp; living pieces — cushion covers and posters for quieter rooms.</li>
          <li>Drinkware and stationery for slow mornings and slower notebooks.</li>
          <li>A small pet collection, for the quiet companions in our lives.</li>
        </ul>
        <h2>How we work</h2>
        <p>
          Designs are created in our studio, checked carefully, and sent to print partners only after
          an order is confirmed. Every order is quality-checked before dispatch, and if anything
          arrives damaged, misprinted or simply wrong, we reprint or refund it — see our{' '}
          <Link href="/policies/returns">Return &amp; Refund Policy</Link>.
        </p>
        <h2>Still, forming</h2>
        <p>
          We add new forms slowly and retire them honestly. If you would like a quiet note when
          something new arrives, join <Link href="/">The List</Link> in the footer — or simply
          come back when you are ready for something considered.
        </p>
        <p style={{ marginTop: 24 }}><Link className="btn" href="/shop">Browse the Collection</Link></p>
      </div>
    </div>
  );
}
