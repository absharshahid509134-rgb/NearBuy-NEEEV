import Link from 'next/link';
import { getCatalogue, searchCatalogue } from '@/lib/catalogue';
import { ProductCard } from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const { products, source } = await getCatalogue();
  const results = searchCatalogue(products, q);

  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Search</h1>
        <p className="lede">Look for a form by name or collection — “tee”, “mug”, “stationery”…</p>
      </header>

      <form className="search-form" action="/search" role="search">
        <label htmlFor="search-q" style={{ position: 'absolute', left: '-9999px' }}>Search products</label>
        <input id="search-q" name="q" type="search" defaultValue={q} placeholder="Search pieces…" autoComplete="off" />
        <button type="submit">Search</button>
      </form>

      {source === 'unconfigured' && (
        <p className="notice" role="status">The live catalogue has not been connected yet — search activates when pieces are published in the database.</p>
      )}

      {q.trim() && (
        <p className="muted" style={{ marginTop: 20 }}>
          {results.length} result{results.length === 1 ? '' : 's'} for “{q.trim()}”
        </p>
      )}

      {results.length === 0 ? (
        <div className="empty-state">
          <p>Nothing matches that search yet.</p>
          <p style={{ marginTop: 16 }}><Link className="btn btn--outline" href="/shop">Browse Shop All</Link></p>
        </div>
      ) : (
        <div className="product-grid" style={{ marginTop: 24 }}>
          {results.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
