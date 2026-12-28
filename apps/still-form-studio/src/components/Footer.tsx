import Link from 'next/link';
import { NewsletterForm } from './NewsletterForm';

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'Shop',
    links: [
      { href: '/men', label: 'Men' },
      { href: '/women', label: 'Women' },
      { href: '/kids', label: 'Kids' },
      { href: '/accessories', label: 'Accessories' },
      { href: '/home-living', label: 'Home & Living' },
      { href: '/drinkware', label: 'Drinkware' },
      { href: '/stationery', label: 'Stationery' },
      { href: '/pets', label: 'Pet Collection' },
    ],
  },
  {
    title: 'Help',
    links: [
      { href: '/track', label: 'Track your order' },
      { href: '/account', label: 'My Account' },
      { href: '/faq', label: 'FAQ' },
      { href: '/policies/shipping', label: 'Shipping Policy' },
      { href: '/policies/returns', label: 'Returns & Refunds' },
      { href: '/contact', label: 'Contact Us' },
    ],
  },
  {
    title: 'Studio',
    links: [
      { href: '/about', label: 'About Us' },
      { href: '/policies/privacy', label: 'Privacy Policy' },
      { href: '/policies/terms', label: 'Terms & Conditions' },
      { href: '/shop', label: 'Shop All' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__top">
        <div>
          <Link href="/" className="brand">Still Form <em>Studio</em></Link>
          <p className="site-footer__statement">A quieter kind <em>of statement.</em></p>
          <p style={{ marginTop: 16, opacity: 0.75, fontSize: 14 }}>
            Print-on-demand clothing &amp; lifestyle goods,<br />made to order in India.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h4>{col.title}</h4>
            <ul>
              {col.links.map((l) => (
                <li key={l.href + l.label}><Link href={l.href}>{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h4>The List</h4>
          <NewsletterForm />
        </div>
      </div>
      <div className="site-footer__bottom">
        <span>© {new Date().getFullYear()} Still Form Studio · India</span>
        <span>Printed to order · No overproduction</span>
        <span><a href="mailto:hello@stillform.studio" style={{ color: 'inherit' }}>hello@stillform.studio</a></span>
      </div>
    </footer>
  );
}
