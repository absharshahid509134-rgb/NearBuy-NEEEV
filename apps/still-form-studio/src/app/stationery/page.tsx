import type { Metadata } from 'next';
import { categoryBySlug } from '@/lib/catalogue';
import { CategoryPage } from '@/components/CategoryPage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Stationery', description: 'Still Form Studio — Stationery. Print-on-demand pieces made to order in India.' };

export default function Page() {
  const category = categoryBySlug('stationery')!;
  return <CategoryPage category={category} />;
}
