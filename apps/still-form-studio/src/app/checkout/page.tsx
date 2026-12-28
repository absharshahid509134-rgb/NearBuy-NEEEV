import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCatalogue, variantIndex, isDbConfigured } from '@/lib/catalogue';
import { parseCartCookie, priceCart } from '@/lib/cart';
import { formatINR } from '@/lib/money';
import { CheckoutForm } from './CheckoutForm';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const { products, source } = await getCatalogue();
  const store = await cookies();
  const lines = parseCartCookie(store.get('sf_cart')?.value);
  const priced = priceCart(lines, variantIndex(products));
  const dbReady = isDbConfigured() && source === 'db';
  const razorpayReady = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="breadcrumbs"><Link href="/cart">Bag</Link> · Checkout</p>
        <h1>Checkout</h1>
      </header>

      {priced.lines.length === 0 ? (
        <div className="empty-state">
          <p>Your bag is empty.</p>
          <p style={{ marginTop: 16 }}><Link className="btn" href="/shop">Shop All</Link></p>
        </div>
      ) : (
        <div className="split" style={{ alignItems: 'start' }}>
          <div>
            <table>
              <thead><tr><th>Order summary</th><th></th></tr></thead>
              <tbody>
                {priced.lines.map((l) => (
                  <tr key={l.variantId}><td>{l.label} × {l.qty}</td><td className="price">{formatINR(l.lineTotalPaise)}</td></tr>
                ))}
                <tr><td>Shipping</td><td className="price">{priced.shippingPaise === 0 ? 'Free' : formatINR(priced.shippingPaise)}</td></tr>
                <tr><td><strong>Total (taxes included)</strong></td><td className="price"><strong>{formatINR(priced.totalPaise)}</strong></td></tr>
              </tbody>
            </table>
            <p className="muted" style={{ marginTop: 16 }}>
              Printed to order: allow 5–7 business days for printing plus delivery time across India.
              Read our <Link href="/policies/shipping">Shipping Policy</Link> and{' '}
              <Link href="/policies/returns">Return &amp; Refund Policy</Link>.
            </p>
          </div>
          <div>
            {!dbReady && (
              <p className="notice error" role="alert">
                <strong>Checkout is not live yet.</strong> Orders need the PostgreSQL database (and the
                imported live catalogue). Nothing was charged and no order was created — this page previews
                the checkout flow until setup is complete.
              </p>
            )}
            {dbReady && !razorpayReady && (
              <p className="notice" role="status">
                Online payment opens at launch: Razorpay keys are not configured yet. Submitting creates
                your order as <em>payment pending</em> — nothing is charged now.
              </p>
            )}
            <CheckoutForm
              disabled={!dbReady}
              idempotencyKey={typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now())}
            />
          </div>
        </div>
      )}
    </div>
  );
}
