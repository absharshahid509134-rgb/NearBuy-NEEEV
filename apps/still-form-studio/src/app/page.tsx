import Link from 'next/link';
import {
  getCatalogue,
  CATEGORIES,
  productsInCategory,
  type CatalogueProduct,
} from '@/lib/catalogue';
import { ProductCard } from '@/components/ProductCard';
import { NewsletterForm } from '@/components/NewsletterForm';

export const dynamic = 'force-dynamic';

function CollectionSection({
  id, eyebrow, title, blurb, href, products, limit = 4,
}: {
  id?: string; eyebrow: string; title: string; blurb?: string; href: string;
  products: CatalogueProduct[]; limit?: number;
}) {
  if (products.length === 0) return null;
  return (
    <section className="wrap section--tight" {...(id ? { id } : {})}>
      <div className="section-head" data-reveal>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
        {blurb && <p>{blurb}</p>}
      </div>
      <div className="product-grid">
        {products.slice(0, limit).map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      <p style={{ marginTop: 28 }}><Link className="link-arrow" href={href}>View all →</Link></p>
    </section>
  );
}

export default async function HomePage() {
  const { products, source } = await getCatalogue();
  const byNewest = [...products].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const bestSellers = products.filter((p) => p.salesCount > 0).sort((a, b) => b.salesCount - a.salesCount);
  const lifestyle = products.filter((p) => p.category === 'home-living' || p.category === 'drinkware');

  return (
    <>
      {/* 3–4. Editorial hero + Shop Now */}
      <section className="hero-full">
        <div className="wrap hero-full__grid">
          <div>
            <span className="eyebrow" data-reveal>Still Form Studio — India</span>
            <h1 data-reveal>A quieter kind <em>of statement.</em></h1>
            <p className="lede" data-reveal style={{ marginTop: 20 }}>
              Clothing and lifestyle goods printed to order on beautiful bases —
              warm ivory, soft beige and charcoal. No seasons shouting at you.
              Just considered forms, made when you ask for them.
            </p>
            <div className="hero__cta" data-reveal>
              <Link className="btn" href="/shop">Shop Now</Link>
              <Link className="btn btn--outline" href="/about">Our Story</Link>
            </div>
            <div className="hero__meta" data-reveal>
              <span>Printed to order in India</span>
              <span>Free shipping over ₹999</span>
              <span>No overproduction</span>
            </div>
          </div>
          <div className="hero-full__visual" data-reveal aria-hidden="true">
            <span className="hero-full__mono">S</span>
            <p>form follows feeling,<br />printed slowly.</p>
          </div>
        </div>
      </section>

      {source === 'unconfigured' && (
        <div className="wrap">
          <p className="notice" role="status">
            <strong>The collection is being prepared.</strong> The live catalogue connects here from
            the database as pieces are published — check back shortly, or join The List below for a quiet note.
          </p>
        </div>
      )}

      {/* 5. Featured collections */}
      <section className="wrap section--tight">
        <div className="section-head" data-reveal>
          <span className="eyebrow">Featured collections</span>
          <h2>Begin anywhere.</h2>
        </div>
        <div className="cat-grid">
          {CATEGORIES.map((cat) => {
            const count = productsInCategory(products, cat.slug).length;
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

      {/* 6. Best Sellers — only with real paid-order counts */}
      <CollectionSection
        eyebrow="Most loved" title="Best Sellers"
        blurb="Ranked by real orders placed with the studio."
        href="/shop?sort=best-selling" products={bestSellers}
      />

      {/* 7. New Arrivals */}
      <CollectionSection
        eyebrow="Just formed" title="New Arrivals"
        blurb="The most recent pieces to join the studio."
        href="/shop?sort=newest" products={byNewest}
      />

      {/* 8–12. Collection spotlights */}
      <CollectionSection eyebrow="For him" title="Men's Collection" href="/men"
        products={productsInCategory(products, 'men')} />
      <CollectionSection eyebrow="For her" title="Women's Collection" href="/women"
        products={productsInCategory(products, 'women')} />
      <CollectionSection eyebrow="Small forms" title="Kids Collection" href="/kids"
        products={productsInCategory(products, 'kids')} />
      <CollectionSection eyebrow="Everyday carry" title="Accessories" href="/accessories"
        products={productsInCategory(products, 'accessories')} />
      <CollectionSection eyebrow="Rooms & rituals" title="Lifestyle & Home"
        blurb="Drinkware and pieces for quieter rooms."
        href="/home-living" products={lifestyle} />

      {/* 13. Brand story */}
      <section className="section--sand section">
        <div className="wrap split">
          <div className="split__visual" data-reveal aria-hidden="true">
            <span>still, forming —<br />slowly, on purpose.</span>
          </div>
          <div data-reveal>
            <span className="eyebrow">Our story</span>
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

      {/* 14. Brand lifestyle imagery (tonal editorial panels until photography arrives) */}
      <section className="wrap section--tight" aria-label="Studio lifestyle">
        <div className="section-head" data-reveal>
          <span className="eyebrow">In situ</span>
          <h2>Quiet pieces, <span style={{ fontStyle: 'italic', color: 'var(--accent)' }}>real rooms.</span></h2>
        </div>
        <div className="lifestyle-grid">
          <figure className="lifestyle-tile lifestyle-tile--1" data-reveal>
            <figcaption>Morning light,<br />slow forms.</figcaption>
          </figure>
          <figure className="lifestyle-tile lifestyle-tile--2" data-reveal>
            <figcaption>Carried daily,<br />held gently.</figcaption>
          </figure>
          <figure className="lifestyle-tile lifestyle-tile--3" data-reveal>
            <figcaption>For small<br />companions.</figcaption>
          </figure>
        </div>
      </section>

      {/* Values */}
      <section className="wrap section--tight">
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

      {/* 15. Newsletter */}
      <section className="newsletter-band">
        <div className="wrap newsletter-band__inner" data-reveal>
          <div>
            <span className="eyebrow" style={{ color: 'var(--beige-2)' }}>The List</span>
            <h2 style={{ color: 'var(--ivory)', marginTop: 10 }}>Occasional notes,<br />when there is something to say.</h2>
          </div>
          <NewsletterForm />
        </div>
      </section>

      {/* 16. Social */}
      <section className="wrap section--tight" aria-label="Follow the studio">
        <div className="section-head" data-reveal>
          <span className="eyebrow">Follow the studio</span>
          <h2>@stillform.studio</h2>
          <p>Studio notes, new forms and the making of things — shared quietly, when they are ready.</p>
        </div>
        <div className="social-grid" aria-hidden="true">
          {['ivory mornings', 'forms in progress', 'printed slowly', 'carried daily', 'rooms, quieter', 'small companions'].map((label, i) => (
            <div key={label} className={`social-tile social-tile--${(i % 3) + 1}`}>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 16 }}>
          Social profiles open with the studio launch — meanwhile, <Link href="/about">read our story</Link> or{' '}
          <Link href="/contact">write to us</Link>.
        </p>
      </section>
      {/* 17. Footer renders in layout */}
    </>
  );
}
