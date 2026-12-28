import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Still Form Studio — Print-on-demand clothing & lifestyle', template: '%s · Still Form Studio' },
  description: 'Small-batch print-on-demand clothing and lifestyle goods by Still Form Studio (India).',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <header className="site-header">
          <Link href="/" className="brand">Still Form <em>Studio</em></Link>
          <nav>
            <Link href="/shop">Shop</Link>
            <Link href="/cart">Bag</Link>
            <Link href="/admin">Admin</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <p>Still Form Studio · Print-on-demand clothing &amp; lifestyle · India</p>
          <p className="muted">Prices include taxes. Shipping calculated at checkout.</p>
        </footer>
      </body>
    </html>
  );
}
