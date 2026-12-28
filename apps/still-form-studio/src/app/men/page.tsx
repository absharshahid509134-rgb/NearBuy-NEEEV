import type { Metadata } from 'next';
import { categoryBySlug } from '@/lib/catalogue';
import { CategoryPage } from '@/components/CategoryPage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Men', description: 'Still Form Studio — Men. Print-on-demand pieces made to order in India.' };

export default function Page() {
  const category = categoryBySlug('men')!;
  return <CategoryPage category={category} />;
}
