import Link from 'next/link';
import { getCatalogue, categoryBySlug, productsInCategory, type CategoryInfo } from '@/lib/catalogue';
import { ProductCard } from './ProductCard';

export async function CategoryPage({ category }: { category: CategoryInfo }) {
  const { products, source } = await getCatalogue();
  const inCategory = productsInCategory(products, category.slug);

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="breadcrumbs"><Link href="/">Home</Link> · <Link href="/shop">Shop</Link> · {category.name}</p>
        <h1>{category.name}</h1>
        <p className="lede">{category.tagline}</p>
      </header>

      {source === 'unconfigured' && (
        <p className="notice" role="status">
          The live catalogue has not been connected yet. Published pieces in this collection appear here automatically.
        </p>
      )}

      {inCategory.length === 0 ? (
        <div className="empty-state">
          <p>Nothing in {category.name} yet. New forms are added quietly, as they are ready.</p>
          <p style={{ marginTop: 16 }}><Link className="btn btn--outline" href="/shop">Browse Shop All</Link></p>
        </div>
      ) : (
        <div className="product-grid">
          {inCategory.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
