import Link from 'next/link';
import { getCatalogue } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { products, source } = await getCatalogue();
  return (
    <>
      <section className="hero">
        <h1>Printed to order. <em>Form, still.</em></h1>
        <p>Small-batch print-on-demand clothing and lifestyle goods from Still Form Studio, India. Each piece is printed when you order it — no overproduction, no dead stock.</p>
        <p><Link className="btn" href="/shop">Shop the collection</Link></p>
      </section>

      {source === 'sample' && (
        <p className="notice" role="status">
          <strong>Sample catalogue.</strong> The live catalogue CSV has not been imported yet, so
          placeholder products are shown and checkout is disabled. Import via
          <code> npm run catalogue:import -- &lt;file&gt;.csv </code> once the spreadsheet is ready.
        </p>
      )}

      <h2>Featured</h2>
      <div className="grid">
        {products.map((p) => {
          const first = p.variants[0];
          return (
            <Link key={p.id} className="card" href={`/shop/${p.slug}`}>
              <span className="tag">{p.isSample ? 'Sample' : 'Print on demand'}</span>
              <h3>{p.name}</h3>
              {first && (
                <p className="price">
                  {formatINR(first.unitPricePaise)}
                  {first.compareAtPaise != null && <s>{formatINR(first.compareAtPaise)}</s>}
                </p>
              )}
              <p className="muted">{p.variants.length} variant{p.variants.length === 1 ? '' : 's'}</p>
            </Link>
          );
        })}
      </div>
    </>
  );
}
