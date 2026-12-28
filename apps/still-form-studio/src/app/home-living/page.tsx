import type { Metadata } from 'next';
import { categoryBySlug } from '@/lib/catalogue';
import { CategoryPage } from '@/components/CategoryPage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Home & Living', description: 'Still Form Studio — Home & Living. Print-on-demand pieces made to order in India.' };

export default function Page() {
  const category = categoryBySlug('home-living')!;
  return <CategoryPage category={category} />;
}
