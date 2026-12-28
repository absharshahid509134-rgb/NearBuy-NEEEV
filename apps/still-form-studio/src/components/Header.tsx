'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop' },
  { href: '/men', label: 'Men' },
  { href: '/women', label: 'Women' },
  { href: '/kids', label: 'Kids' },
  { href: '/accessories', label: 'Accessories' },
  { href: '/home-living', label: 'Home & Living' },
  { href: '/about', label: 'About' },
];

function readBagCount(): number {
  try {
    const raw = document.cookie.split('; ').find((c) => c.startsWith('sf_cart='))?.slice('sf_cart='.length);
    const parsed = raw ? JSON.parse(decodeURIComponent(raw)) : [];
    return Array.isArray(parsed) ? parsed.reduce((sum: number, l: { qty?: number }) => sum + (Number(l.qty) || 0), 0) : 0;
  } catch {
    return 0;
  }
}

function BagLink() {
  const [count, setCount] = useState(0);
  const pathname = usePathname();
  useEffect(() => {
    const update = () => setCount(readBagCount());
    update();
    window.addEventListener('sf-cart-changed', update);
    window.addEventListener('focus', update);
    return () => {
      window.removeEventListener('sf-cart-changed', update);
      window.removeEventListener('focus', update);
    };
  }, [pathname]);
  return (
    <Link href="/cart" aria-label={`Shopping bag, ${count} item${count === 1 ? '' : 's'}`}>
      Bag{count > 0 && <span className="bag-count" aria-hidden="true">{count}</span>}
    </Link>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isCurrent = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <div className="announcement">Complimentary shipping over ₹999 · Printed to order in India</div>
      <header className="site-header">
        <div className="site-header__inner">
          <button
            className="nav-toggle"
            type="button"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? 'Close' : 'Menu'}
          </button>
          <Link href="/" className="brand">Still Form <em>Studio</em></Link>
          <nav className="main-nav" aria-label="Primary">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isCurrent(item.href) ? 'page' : undefined}>
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="header-tools">
            <Link href="/search" className="header-tools__hide" aria-label="Search products">Search</Link>
            <Link href="/account" className="header-tools__hide" aria-label="My account">Account</Link>
            <BagLink />
          </div>
        </div>
        <nav id="mobile-nav" className={`mobile-nav${open ? ' is-open' : ''}`} aria-label="Mobile">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>
          ))}
          <Link href="/search" onClick={() => setOpen(false)}>Search</Link>
          <Link href="/account" onClick={() => setOpen(false)}>My Account</Link>
          <Link href="/track" onClick={() => setOpen(false)}>Track Order</Link>
        </nav>
      </header>
    </>
  );
}
