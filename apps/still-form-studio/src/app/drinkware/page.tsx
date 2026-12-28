import type { Metadata } from 'next';
import { categoryBySlug } from '@/lib/catalogue';
import { CategoryPage } from '@/components/CategoryPage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Drinkware', description: 'Still Form Studio — Drinkware. Print-on-demand pieces made to order in India.' };

export default function Page() {
  const category = categoryBySlug('drinkware')!;
  return <CategoryPage category={category} />;
}
