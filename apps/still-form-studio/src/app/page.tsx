import Link from 'next/link';
import { getCatalogue, CATEGORIES } from '@/lib/catalogue';
import { ProductCard } from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { products, source } = await getCatalogue();
  const featured = products.slice(0, 8);

  return (
    <>
      <section className="wrap hero">
        <span className="eyebrow" data-reveal>Still Form Studio — India</span>
        <h1 data-reveal>A quieter kind <em>of statement.</em></h1>
        <p className="hero__lede" data-reveal>
          Clothing and lifestyle goods printed to order on beautiful bases —
          warm ivory, soft beige and charcoal. No seasons shouting at you.
          Just considered forms, made when you ask for them.
        </p>
        <div className="hero__cta" data-reveal>
          <Link className="btn" href="/shop">Shop All</Link>
          <Link className="btn btn--outline" href="/about">Our Story</Link>
        </div>
        <div className="hero__meta" data-reveal>
          <span>Printed to order in India</span>
          <span>Free shipping over ₹999</span>
          <span>No overproduction</span>
        </div>
      </section>

      {source === 'sample' && (
        <div className="wrap">
          <p className="notice" role="status">
            <strong>Sample catalogue preview.</strong> The live catalogue CSV has not been imported yet,
            so placeholder products are shown and checkout is disabled.
            Import via <code>npm run catalogue:import -- &lt;file&gt;.csv --apply</code> when ready.
          </p>
        </div>
      )}

      <section className="wrap section--tight">
        <div className="section-head" data-reveal>
          <span className="eyebrow">Collections</span>
          <h2>Begin anywhere.</h2>
        </div>
        <div className="cat-grid">
          {CATEGORIES.map((cat) => {
            const count = products.filter((p) => p.category === cat.slug).length;
            return (
              <Link key={cat.slug} className="cat-tile" href={`/${cat.slug}`} data-reveal>
                <span className="cat-tile__monogram" aria-hidden="true">{cat.monogram}</span>
                <span className="cat-tile__name">{cat.name}</span>
                <span className="cat-tile__count">{count} piece{count === 1 ? '' : 's'}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="wrap section--tight">
        <div className="section-head" data-reveal>
          <span className="eyebrow">Featured</span>
          <h2>Quiet forms, <span style={{ fontStyle: 'italic', color: 'var(--accent)' }}>made to order.</span></h2>
          <p>Each piece is printed only after you order it. Please allow a few extra days — good things are not rushed.</p>
        </div>
        <div className="product-grid">
          {featured.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
        <p style={{ marginTop: 32 }}><Link className="link-arrow" href="/shop">View all pieces →</Link></p>
      </section>

      <section className="section--sand section">
        <div className="wrap split">
          <div className="split__visual" data-reveal aria-hidden="true">
            <span>form follows feeling,<br />printed slowly.</span>
          </div>
          <div data-reveal>
            <span className="eyebrow">Why print on demand</span>
            <h2 style={{ marginTop: 12 }}>Made for you. Not for a warehouse.</h2>
            <p style={{ marginTop: 16, color: 'var(--muted)' }}>
              Every Still Form piece begins when your order does. That means no racks of
              unsold stock, no landfill-bound leftovers — and small, careful print runs
              from our partners in India.
            </p>
            <p style={{ marginTop: 24 }}><Link className="link-arrow" href="/about">Read our story →</Link></p>
          </div>
        </div>
      </section>

      <section className="wrap section">
        <div className="values">
          <div className="value" data-reveal>
            <h3>Printed when ordered</h3>
            <p>Your piece is printed after checkout, then quality-checked and shipped. Please allow 5–7 business days for printing.</p>
          </div>
          <div className="value" data-reveal>
            <h3>Considered materials</h3>
            <p>Soft-hand cottons, matte ceramics and sturdy canvas — chosen to sit quietly in real wardrobes and rooms.</p>
          </div>
          <div className="value" data-reveal>
            <h3>Made right, or replaced</h3>
            <p>If anything arrives damaged, misprinted or wrong, we reprint or refund it. See our returns policy for details.</p>
          </div>
        </div>
      </section>
    </>
  );
}
