import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCatalogue, variantIndex, isDbConfigured } from '@/lib/catalogue';
import { CART_COOKIE, COUPON_COOKIE, parseCartCookie, priceCart, sanitizeCouponCode, type CouponLike } from '@/lib/cart';
import { lookupCoupon } from '@/lib/coupons';
import {
  codMasterEnabled,
  fulfilmentConfigured,
  getStoreConfig,
  gstLabel,
  razorpayConfigured,
} from '@/lib/store-config';
import { formatINR } from '@/lib/money';
import { CheckoutForm } from './CheckoutForm';

export const dynamic = 'force-dynamic';

export default async function CheckoutPage() {
  const { products, source } = await getCatalogue();
  const store = await cookies();
  const lines = parseCartCookie(store.get(CART_COOKIE)?.value);
  const config = getStoreConfig();
  const index = variantIndex(products);

  const appliedCode = sanitizeCouponCode(store.get(COUPON_COOKIE)?.value);
  let coupon: CouponLike | null = null;
  let couponNotice: string | null = null;
  if (appliedCode) {
    const lookup = await lookupCoupon(appliedCode);
    if (lookup.found) coupon = lookup.coupon;
    else if (lookup.reason === 'not_found') couponNotice = `Coupon "${appliedCode}" is no longer recognised and will not be applied.`;
  }

  const priced = priceCart(lines, index, coupon, new Date(), { config, paymentMethod: 'RAZORPAY' });
  if (priced.couponError) couponNotice = priced.couponError;

  const dbReady = isDbConfigured() && source === 'db';
  const razorpayReady = razorpayConfigured();
  const codMaster = codMasterEnabled(config);
  const checkoutLive = dbReady && (razorpayReady || codMaster);
  const gst = gstLabel(config);
  const staleCount = priced.droppedVariantIds.length + priced.unavailableVariantIds.length;

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="breadcrumbs">
          <Link href="/cart">Bag</Link> · Checkout
        </p>
        <h1>Checkout</h1>
        <p className="lede">One page — your details, delivery address and payment. Totals below are priced on the server.</p>
      </header>

      {priced.lines.length === 0 ? (
        <div className="empty-state">
          <p>Your bag is empty.</p>
          {staleCount > 0 && <p>Some saved items are no longer available — review your bag to clear them.</p>}
          <p style={{ marginTop: 16 }}>
            <Link className="btn" href="/shop">
              Shop All
            </Link>{' '}
            <Link className="btn btn--outline" href="/cart">
              View Bag
            </Link>
          </p>
        </div>
      ) : (
        <div className="checkout-layout">
          <div>
            {!checkoutLive && (
              <p className="notice error" role="alert">
                <strong>Checkout is not live yet.</strong>{' '}
                {!dbReady
                  ? 'Orders need the PostgreSQL database and the imported live catalogue. Nothing will be charged and no order will be created until setup is complete — this page previews the full checkout flow.'
                  : 'Payment integrations are still being tested, so ordering is paused. No order will be created until Razorpay (or approved COD fulfilment) is live.'}
              </p>
            )}
            {dbReady && razorpayReady && (
              <p className="notice" role="status">
                Secure online payment via Razorpay. Cash on Delivery appears only when enabled for your PIN code.
              </p>
            )}
            {couponNotice && (
              <p className="notice error" role="alert">
                {couponNotice}
              </p>
            )}
            {staleCount > 0 && (
              <p className="notice" role="status">
                Some bag items are no longer available and are excluded below.{' '}
                <Link href="/cart">Review your bag</Link>
              </p>
            )}
            {priced.quantityAdjustments.length > 0 && (
              <p className="notice" role="status">Some quantities were adjusted to available stock.</p>
            )}

            <CheckoutForm
              disabled={!checkoutLive}
              razorpayAvailable={razorpayReady}
              codConfig={{
                codEnabled: config.codEnabled,
                codFeePaise: config.codFeePaise,
                codMaxOrderPaise: config.codMaxOrderPaise,
                codExcludedPinPrefixes: config.codExcludedPinPrefixes,
              }}
              codFulfilmentReady={fulfilmentConfigured()}
              totalPaise={priced.totalPaise}
              totalLabel={formatINR(priced.totalPaise)}
              initialCouponCode={coupon?.code ?? appliedCode}
            />
          </div>

          <aside className="checkout-summary" aria-label="Order summary">
            <h2>Order summary</h2>
            <ul className="summary-items">
              {priced.lines.map((l) => (
                <li key={l.variantId}>
                  <span className="summary-item__media" aria-hidden="true">
                    {l.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.imageUrl} alt="" />
                    ) : (
                      <span className="mono">{(l.productName ?? l.label).replace(/^The\s+/i, '').charAt(0).toUpperCase()}</span>
                    )}
                  </span>
                  <span className="summary-item__main">
                    <span className="summary-item__name">{l.productName ?? l.label}</span>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {l.label} · Qty {l.qty}
                      {l.capped ? ' (adjusted to stock)' : ''}
                    </span>
                    <span className="muted" style={{ fontSize: 13 }}>
                      {formatINR(l.unitPricePaise)} each
                    </span>
                  </span>
                  <span className="price">{formatINR(l.lineTotalPaise)}</span>
                </li>
              ))}
            </ul>
            <dl className="summary-rows">
              <div>
                <dt>Subtotal</dt>
                <dd className="price">{formatINR(priced.subtotalPaise)}</dd>
              </div>
              {priced.discountPaise > 0 && (
                <div>
                  <dt>Discount{coupon ? ` (${coupon.code})` : ''}</dt>
                  <dd className="price">− {formatINR(priced.discountPaise)}</dd>
                </div>
              )}
              <div>
                <dt>Shipping</dt>
                <dd className="price">{priced.shippingPaise === 0 ? 'Free' : formatINR(priced.shippingPaise)}</dd>
              </div>
              {gst && priced.taxPaise > 0 && (
                <div>
                  <dt>{gst}</dt>
                  <dd className="price">{formatINR(priced.taxPaise)}</dd>
                </div>
              )}
              {config.codEnabled && config.codFeePaise > 0 && (
                <div>
                  <dt>COD fee (if chosen)</dt>
                  <dd className="price">{formatINR(config.codFeePaise)}</dd>
                </div>
              )}
              <div className="summary-total">
                <dt>Total{config.gstPricesIncludeTax ? ' (taxes included)' : ''}</dt>
                <dd className="price">{formatINR(priced.totalPaise)}</dd>
              </div>
            </dl>
            <p className="muted" style={{ fontSize: 13 }}>
              {priced.shippingPaise === 0
                ? 'Free shipping applied.'
                : `Add ${formatINR(priced.amountToFreeShippingPaise)} more for free shipping.`}{' '}
              Printed to order: allow 5–7 business days for printing plus delivery across India. Read our{' '}
              <Link href="/policies/shipping">Shipping Policy</Link> and{' '}
              <Link href="/policies/returns">Return &amp; Refund Policy</Link>.
            </p>
            <p className="muted" style={{ fontSize: 13 }}>
              <Link href="/cart">← Back to bag</Link> to change sizes, colours or quantities.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
