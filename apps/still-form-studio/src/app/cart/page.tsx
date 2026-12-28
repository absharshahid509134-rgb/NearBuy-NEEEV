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
    <>
      <h1>Your bag</h1>
      {source === 'sample' && (
        <p className="notice" role="status">Sample catalogue — checkout opens once the live catalogue and payment provider are configured.</p>
      )}
      {priced.droppedVariantIds.length > 0 && (
        <p className="notice error" role="alert">Some items are no longer available and were removed from pricing.</p>
      )}
      {priced.lines.length === 0 ? (
        <p>Your bag is empty. <Link href="/shop">Browse the shop →</Link></p>
      ) : (
        <>
          <table>
            <thead><tr><th>Item</th><th>Qty</th><th>Line total</th><th></th></tr></thead>
            <tbody>
              {priced.lines.map((l) => (
                <tr key={l.variantId}>
                  <td>{l.label}<br /><span className="muted">{formatINR(l.unitPricePaise)} each</span></td>
                  <td><CartControls variantId={l.variantId} qty={l.qty} /></td>
                  <td>{formatINR(l.lineTotalPaise)}</td>
                  <td><CartControls variantId={l.variantId} qty={l.qty} removeOnly /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>Subtotal: <strong>{formatINR(priced.subtotalPaise)}</strong></p>
          <p className="muted">Shipping {priced.shippingPaise === 0 ? 'is free on this order' : `(${formatINR(priced.shippingPaise)}) is confirmed at checkout`}. Taxes included.</p>
          <p><Link className="btn" href="/checkout">Checkout</Link></p>
        </>
      )}
    </>
  );
}
