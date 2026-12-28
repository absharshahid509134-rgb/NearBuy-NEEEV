import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCatalogue, variantIndex } from '@/lib/catalogue';
import { parseCartCookie, priceCart } from '@/lib/cart';
import { formatINR } from '@/lib/money';
import { CartControls } from './CartControls';

export const dynamic = 'force-dynamic';

export default async function CartPage() {
  const { products, source } = await getCatalogue();
  const store = await cookies();
  const lines = parseCartCookie(store.get('sf_cart')?.value);
  const priced = priceCart(lines, variantIndex(products));

  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Your Bag</h1>
        <p className="lede">Pieces are printed to order after checkout — please allow a few extra days.</p>
      </header>

      {source === 'unconfigured' && (
        <p className="notice" role="status">The live catalogue is not connected yet — checkout opens once published products and payments are configured.</p>
      )}
      {priced.droppedVariantIds.length > 0 && (
        <p className="notice error" role="alert">Some items are no longer available and were removed from pricing.</p>
      )}

      {priced.lines.length === 0 ? (
        <div className="empty-state">
          <p>Your bag is empty — for now.</p>
          <p style={{ marginTop: 16 }}><Link className="btn" href="/shop">Shop All</Link></p>
        </div>
      ) : (
        <>
          <table>
            <thead><tr><th>Item</th><th>Quantity</th><th>Line total</th><th></th></tr></thead>
            <tbody>
              {priced.lines.map((l) => (
                <tr key={l.variantId}>
                  <td>{l.label}<br /><span className="muted">{formatINR(l.unitPricePaise)} each</span></td>
                  <td><CartControls variantId={l.variantId} qty={l.qty} /></td>
                  <td className="price">{formatINR(l.lineTotalPaise)}</td>
                  <td><CartControls variantId={l.variantId} qty={l.qty} removeOnly /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ marginTop: 20 }}>Subtotal: <strong className="price">{formatINR(priced.subtotalPaise)}</strong></p>
          <p className="muted">
            {priced.shippingPaise === 0
              ? 'Shipping is free on this order.'
              : `Shipping (${formatINR(priced.shippingPaise)}) is confirmed at checkout — free over ₹999.`}{' '}
            Taxes included in prices.
          </p>
          <p style={{ marginTop: 24 }}><Link className="btn" href="/checkout">Proceed to Checkout</Link></p>
        </>
      )}
    </div>
  );
}
