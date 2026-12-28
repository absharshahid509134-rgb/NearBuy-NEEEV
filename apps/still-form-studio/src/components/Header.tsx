'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/shop', label: 'Shop All' },
  { href: '/men', label: 'Men' },
  { href: '/women', label: 'Women' },
  { href: '/kids', label: 'Kids' },
  { href: '/accessories', label: 'Accessories' },
  { href: '/home-living', label: 'Home & Living' },
  { href: '/drinkware', label: 'Drinkware' },
  { href: '/stationery', label: 'Stationery' },
  { href: '/pets', label: 'Pets' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isCurrent = (href: string) =>
    href === '/shop' ? pathname === '/shop' : pathname === href || pathname.startsWith(`${href}/`);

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
            <Link href="/search" className="header-tools__hide" aria-label="Search">Search</Link>
            <Link href="/track" className="header-tools__hide">Track</Link>
            <Link href="/account" className="header-tools__hide">Account</Link>
            <Link href="/cart">Bag</Link>
          </div>
        </div>
        <nav id="mobile-nav" className={`mobile-nav${open ? ' is-open' : ''}`} aria-label="Mobile">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>
          ))}
          <Link href="/search" onClick={() => setOpen(false)}>Search</Link>
          <Link href="/track" onClick={() => setOpen(false)}>Track Order</Link>
          <Link href="/account" onClick={() => setOpen(false)}>My Account</Link>
        </nav>
      </header>
    </>
  );
}
