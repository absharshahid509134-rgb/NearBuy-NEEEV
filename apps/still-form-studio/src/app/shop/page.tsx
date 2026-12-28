import Link from 'next/link';
import { getCatalogue } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function ShopPage() {
  const { products, source } = await getCatalogue();
  return (
    <>
      <h1>Shop</h1>
      {source === 'sample' && (
        <p className="notice" role="status">Sample catalogue — live products appear here after the catalogue CSV is imported into the database.</p>
      )}
      <div className="grid">
        {products.map((p) => {
          const first = p.variants[0];
          return (
            <Link key={p.id} className="card" href={`/shop/${p.slug}`}>
              <span className="tag">{p.isSample ? 'Sample' : 'Print on demand'}</span>
              <h3>{p.name}</h3>
              {p.description && <p className="muted">{p.description}</p>}
              {first && (
                <p className="price">
                  {formatINR(first.unitPricePaise)}
                  {first.compareAtPaise != null && <s>{formatINR(first.compareAtPaise)}</s>}
                </p>
              )}
            </Link>
          );
        })}
      </div>
    </>
  );
}
