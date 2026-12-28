import Link from 'next/link';
import { getCatalogue, CATEGORIES } from '@/lib/catalogue';
import { parseShopParams, applyShopFilters, paginate, shopUrl } from '@/lib/shop-filters';
import { ProductCard } from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest first' },
  { value: 'best-selling', label: 'Best selling' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A–Z' },
];

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseShopParams(await searchParams);
  const { products, source } = await getCatalogue();
  const filtered = applyShopFilters(products, params);
  const { items, page, pageCount, total } = paginate(filtered, params.page, params.pageSize);

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="breadcrumbs"><Link href="/">Home</Link> · Shop</p>
        <h1>Shop All</h1>
        <p className="lede">Every published form, in one quiet place — clothing, drinkware, stationery and pieces for home and pets.</p>
      </header>

      {source === 'unconfigured' && (
        <p className="notice" role="status">
          The live catalogue has not been connected yet. Pieces appear here automatically as they are
          published in the database — nothing unpublished is ever shown.
        </p>
      )}

      <form className="filter-bar" action="/shop" method="get" role="search">
        <div className="filter-bar__group">
          <span className="filter-bar__label">Collection</span>
          <div className="filter-chips">
            <Link
              className="filter-chip"
              aria-current={!params.category ? 'true' : undefined}
              href={shopUrl(params, { category: null, page: 1 })}
            >All</Link>
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.slug}
                className="filter-chip"
                aria-current={params.category === cat.slug ? 'page' : undefined}
                href={shopUrl(params, { category: cat.slug, page: 1 })}
              >{cat.name}</Link>
            ))}
          </div>
          <input type="hidden" name="category" value={params.category ?? ''} />
        </div>

        <div className="filter-bar__row">
          <label className="filter-field">
            Min ₹
            <input name="min" type="number" min={0} step="1" inputMode="numeric"
              defaultValue={params.minPaise != null ? params.minPaise / 100 : ''} placeholder="0" />
          </label>
          <label className="filter-field">
            Max ₹
            <input name="max" type="number" min={0} step="1" inputMode="numeric"
              defaultValue={params.maxPaise != null ? params.maxPaise / 100 : ''} placeholder="Any" />
          </label>
          <label className="filter-check">
            <input type="checkbox" name="available" value="1" defaultChecked={params.availableOnly} />
            Available now only
          </label>
          <label className="filter-field">
            Sort
            <select name="sort" defaultValue={params.sort}>
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <button className="btn btn--outline btn--sm" type="submit">Apply</button>
          <Link className="btn btn--text" href="/shop">Clear all</Link>
        </div>
      </form>

      <p className="muted" style={{ margin: '20px 0 4px' }}>
        Showing {items.length} of {total} published piece{total === 1 ? '' : 's'}
        {params.category ? ` in ${CATEGORIES.find((c) => c.slug === params.category)?.name ?? params.category}` : ''}
      </p>

      {items.length === 0 ? (
        <div className="empty-state">
          <p>No published pieces match those filters yet.</p>
          <p style={{ marginTop: 16 }}><Link className="btn btn--outline" href="/shop">Clear filters</Link></p>
        </div>
      ) : (
        <div className="product-grid" style={{ marginTop: 16 }}>
          {items.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}

      {pageCount > 1 && (
        <nav className="pagination" aria-label="Shop pages">
          {page > 1 && <Link className="btn btn--outline btn--sm" href={shopUrl(params, { page: page - 1 })}>← Previous</Link>}
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              className={`pagination__page${n === page ? ' is-current' : ''}`}
              aria-current={n === page ? 'page' : undefined}
              href={shopUrl(params, { page: n })}
            >{n}</Link>
          ))}
          {page < pageCount && <Link className="btn btn--outline btn--sm" href={shopUrl(params, { page: page + 1 })}>Next →</Link>}
        </nav>
      )}
    </div>
  );
}
