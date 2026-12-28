'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export interface RecentlyViewedCandidate {
  slug: string;
  name: string;
  priceLabel: string | null;
}

const STORAGE_KEY = 'sf_recently_viewed';
const MAX_ITEMS = 8;

function readSlugs(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Records the current product in localStorage (this browser only) and shows
 * previously-viewed published pieces. Renders nothing on first visit or
 * when there is nothing else to show — no fake "recently viewed" entries.
 */
export function RecentlyViewed({ currentSlug, candidates }: { currentSlug: string; candidates: RecentlyViewedCandidate[] }) {
  const [items, setItems] = useState<RecentlyViewedCandidate[]>([]);

  useEffect(() => {
    const previous = readSlugs().filter((slug) => slug !== currentSlug);
    setItems(previous
      .map((slug) => candidates.find((c) => c.slug === slug))
      .filter((c): c is RecentlyViewedCandidate => Boolean(c))
      .slice(0, MAX_ITEMS));
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([currentSlug, ...previous].slice(0, MAX_ITEMS + 4)));
    } catch {
      /* private mode — recently viewed is best-effort */
    }
  }, [currentSlug, candidates]);

  if (items.length === 0) return null;

  return (
    <section className="wrap section--tight">
      <div className="section-head">
        <span className="eyebrow">Continue browsing</span>
        <h2>Recently Viewed</h2>
      </div>
      <div className="recent-row">
        {items.map((item) => (
          <Link key={item.slug} className="recent-item" href={`/shop/${item.slug}`}>
            <span className="recent-item__mono" aria-hidden="true">{item.name.replace(/^The\s+/i, '').charAt(0).toUpperCase()}</span>
            <span>
              <b>{item.name}</b>
              {item.priceLabel && <span className="muted"> · {item.priceLabel}</span>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
