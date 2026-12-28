import type { Metadata } from 'next';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { RevealObserver } from '@/components/Reveal';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Still Form Studio — A Quieter Kind of Statement', template: '%s · Still Form Studio' },
  description:
    'Premium print-on-demand clothing and lifestyle accessories from India. Warm ivory minimalism, made to order — a quieter kind of statement.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        <Header />
        <main>{children}</main>
        <Footer />
        <RevealObserver />
      </body>
    </html>
  );
}
