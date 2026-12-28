/**
 * Shop collection logic — pure functions over the published catalogue.
 * URL-driven (shareable, back-button friendly):
 *   /shop?category=men&max=999&available=1&sort=newest&page=2
 * Prices in URL are rupees; internally paise. Sorting by "best-selling"
 * uses the real DB salesCount (paid orders only) — no fake numbers.
 */
import { isPurchasable, productMinPrice, type CatalogueProduct } from './catalogue';
import { parseINRToPaise } from './money';

export type ShopSort = 'featured' | 'newest' | 'best-selling' | 'price-asc' | 'price-desc' | 'name';

export interface ShopParams {
  category: string | null;
  minPaise: number | null;
  maxPaise: number | null;
  availableOnly: boolean;
  sort: ShopSort;
  page: number;
  pageSize: number;
}

export const SHOP_PAGE_SIZE = 12;

export function parseShopParams(params: {
  category?: string | string[];
  min?: string | string[];
  max?: string | string[];
  available?: string | string[];
  sort?: string | string[];
  page?: string | string[];
}): ShopParams {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
  const rupeesToPaise = (raw: string): number | null => {
    if (!raw.trim()) return null;
    try {
      return parseINRToPaise(raw);
    } catch {
      return null;
    }
  };

  const sortRaw = first(params.sort);
  const sort: ShopSort = (['featured', 'newest', 'best-selling', 'price-asc', 'price-desc', 'name'] as const).includes(sortRaw as ShopSort)
    ? (sortRaw as ShopSort)
    : 'featured';

  const pageNum = Number.parseInt(first(params.page), 10);

  return {
    category: first(params.category).trim() || null,
    minPaise: rupeesToPaise(first(params.min)),
    maxPaise: rupeesToPaise(first(params.max)),
    availableOnly: first(params.available) === '1',
    sort,
    page: Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1,
    pageSize: SHOP_PAGE_SIZE,
  };
}

export function applyShopFilters(products: CatalogueProduct[], params: ShopParams): CatalogueProduct[] {
  let out = [...products];

  if (params.category) {
    out = out.filter((p) => p.category === params.category);
  }

  if (params.minPaise != null || params.maxPaise != null) {
    out = out.filter((p) => {
      const price = productMinPrice(p);
      if (price == null) return false; // unpriced pieces can't match a price filter
      if (params.minPaise != null && price < params.minPaise) return false;
      if (params.maxPaise != null && price > params.maxPaise) return false;
      return true;
    });
  }

  if (params.availableOnly) {
    out = out.filter(isPurchasable);
  }

  switch (params.sort) {
    case 'newest':
      out.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      break;
    case 'best-selling':
      out.sort((a, b) => b.salesCount - a.salesCount || b.createdAt.getTime() - a.createdAt.getTime());
      break;
    case 'price-asc':
      out.sort((a, b) => (productMinPrice(a) ?? Number.MAX_SAFE_INTEGER) - (productMinPrice(b) ?? Number.MAX_SAFE_INTEGER));
      break;
    case 'price-desc':
      out.sort((a, b) => (productMinPrice(b) ?? -1) - (productMinPrice(a) ?? -1));
      break;
    case 'name':
      out.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'featured':
    default:
      // Stable: best-selling first (real counts), then newest. With no sales
      // yet this is newest-first — no ranking is invented.
      out.sort((a, b) => b.salesCount - a.salesCount || b.createdAt.getTime() - a.createdAt.getTime());
      break;
  }

  return out;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageCount: number;
  total: number;
}

export function paginate<T>(items: T[], page: number, pageSize: number): Paginated<T> {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const start = (safePage - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page: safePage, pageCount, total };
}

/** Build a /shop URL preserving all current params except the override. */
export function shopUrl(params: ShopParams, override: Partial<ShopParams>): string {
  const merged = { ...params, ...override };
  const qs = new URLSearchParams();
  if (merged.category) qs.set('category', merged.category);
  if (merged.minPaise != null) qs.set('min', String(merged.minPaise / 100));
  if (merged.maxPaise != null) qs.set('max', String(merged.maxPaise / 100));
  if (merged.availableOnly) qs.set('available', '1');
  if (merged.sort !== 'featured') qs.set('sort', merged.sort);
  if (merged.page > 1) qs.set('page', String(merged.page));
  const query = qs.toString();
  return query ? `/shop?${query}` : '/shop';
}
