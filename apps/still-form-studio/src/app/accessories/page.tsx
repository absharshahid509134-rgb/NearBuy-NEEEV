import type { Metadata } from 'next';
import { categoryBySlug } from '@/lib/catalogue';
import { CategoryPage } from '@/components/CategoryPage';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Accessories', description: 'Still Form Studio — Accessories. Print-on-demand pieces made to order in India.' };

export default function Page() {
  const category = categoryBySlug('accessories')!;
  return <CategoryPage category={category} />;
}
