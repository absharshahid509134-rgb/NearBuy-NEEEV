import Link from 'next/link';
import { getCatalogue } from '@/lib/catalogue';
import { ProductCard } from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

export default async function ShopAllPage() {
  const { products, source } = await getCatalogue();
  return (
    <div className="wrap">
      <header className="page-head">
        <p className="breadcrumbs"><Link href="/">Home</Link> · Shop All</p>
        <h1>Shop All</h1>
        <p className="lede">Every form, in one quiet place — clothing, drinkware, stationery and pieces for home and pets.</p>
      </header>
      {source === 'sample' && (
        <p className="notice" role="status">Sample catalogue preview — live products appear here after the catalogue CSV is imported.</p>
      )}
      <div className="product-grid">
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
    </div>
  );
}
