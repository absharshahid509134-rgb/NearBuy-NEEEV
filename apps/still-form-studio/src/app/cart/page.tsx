import Link from 'next/link';
import { cookies } from 'next/headers';
import { getCatalogue, variantIndex, productForVariant } from '@/lib/catalogue';
import { CART_COOKIE, COUPON_COOKIE, parseCartCookie, priceCart, sanitizeCouponCode, type CouponLike } from '@/lib/cart';
import { lookupCoupon } from '@/lib/coupons';
import { getStoreConfig, gstLabel } from '@/lib/store-config';
import { formatINR } from '@/lib/money';
import { CartLineControls, CartRemoveButton, type CartVariantOption } from './CartControls';
import { CouponForm } from './CouponForm';

export const dynamic = 'force-dynamic';

export default async function CartPage() {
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
    else if (lookup.reason === 'not_found') couponNotice = `Coupon "${appliedCode}" is no longer recognised and was not applied.`;
  }

  const priced = priceCart(lines, index, coupon, new Date(), { config, paymentMethod: 'RAZORPAY' });
  if (priced.couponError) couponNotice = priced.couponError;

  const staleLines = lines.filter(
    (l) => priced.droppedVariantIds.includes(l.variantId) || priced.unavailableVariantIds.includes(l.variantId),
  );
  const gst = gstLabel(config);

  return (
    <div className="wrap">
      <header className="page-head">
        <h1>Your Bag</h1>
        <p className="lede">Pieces are printed to order after checkout — please allow a few extra days.</p>
      </header>

      {source === 'unconfigured' && (
        <p className="notice" role="status">
          The live catalogue is not connected yet — your bag is saved on this device and will be priced here once
          published products go live.
        </p>
      )}
      {couponNotice && (
        <p className="notice error" role="alert">
          {couponNotice}
        </p>
      )}
      {priced.quantityAdjustments.length > 0 && (
        <p className="notice" role="status">
          Some quantities were adjusted to the available stock before pricing.
        </p>
      )}

      {lines.length === 0 && priced.lines.length === 0 ? (
        <div className="empty-state">
          <p>Your bag is empty — for now.</p>
          <p style={{ marginTop: 16 }}>
            <Link className="btn" href="/shop">
              Shop All
            </Link>
          </p>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-lines">
            {priced.lines.map((l) => {
              const product = l.productSlug ? products.find((p) => p.slug === l.productSlug) : productForVariant(products, l.variantId);
              const variants: CartVariantOption[] = product
                ? product.variants.map((v) => ({
                    variantId: v.variantId,
                    sku: v.sku,
                    supplierSku: v.supplierSku,
                    label: v.label,
                    size: v.size,
                    color: v.color,
                    unitPricePaise: v.unitPricePaise,
                    compareAtPaise: v.compareAtPaise,
                    availability: v.availability,
                    inventoryQty: v.inventoryQty,
                    attributes: v.attributes,
                    imageUrl: v.imageUrl,
                  }))
                : [];
              const maxQty = l.inventoryQty != null && l.inventoryQty > 0 ? Math.min(99, l.inventoryQty) : 99;
              return (
                <article className="cart-line" key={l.variantId}>
                  <div className="cart-line__media" aria-hidden="true">
                    {l.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.imageUrl} alt="" />
                    ) : (
                      <span className="mono">{(l.productName ?? l.label).replace(/^The\s+/i, '').charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="cart-line__main">
                    {l.productSlug ? (
                      <Link className="cart-line__name" href={`/shop/${l.productSlug}`}>
                        {l.productName ?? l.label}
                      </Link>
                    ) : (
                      <span className="cart-line__name">{l.productName ?? l.label}</span>
                    )}
                    <p className="muted" style={{ fontSize: 14 }}>
                      {l.label}
                      {l.sku ? ` · SKU ${l.sku}` : ''}
                    </p>
                    <p className="price" style={{ marginTop: 4 }}>
                      {formatINR(l.unitPricePaise)} each
                      {l.capped && <span className="muted"> · quantity adjusted to available stock</span>}
                    </p>
                    {product && variants.length > 1 && (
                      <CartLineControls
                        productSlug={product.slug}
                        productName={product.name}
                        imageUrl={l.imageUrl ?? product.imageUrl}
                        currentVariantId={l.variantId}
                        qty={l.qty}
                        maxQty={maxQty}
                        variants={variants}
                      />
                    )}
                    {product && variants.length <= 1 && (
                      <div className="cart-qty">
                        <CartQtyOnly variantId={l.variantId} qty={l.qty} maxQty={maxQty} name={l.productName ?? l.label} />
                      </div>
                    )}
                  </div>
                  <div className="cart-line__side">
                    <p className="price">
                      <strong>{formatINR(l.lineTotalPaise)}</strong>
                    </p>
                    <CartRemoveButton variantId={l.variantId} label={l.productName ?? l.label} />
                  </div>
                </article>
              );
            })}

            {staleLines.map((l) => {
              const info = index.get(l.variantId);
              const isUnavailable = priced.unavailableVariantIds.includes(l.variantId);
              return (
                <article className="cart-line cart-line--stale" key={l.variantId}>
                  <div className="cart-line__main">
                    <p className="cart-line__name">{info?.label ?? 'Item no longer available'}</p>
                    <p className="muted" style={{ fontSize: 14 }}>
                      {isUnavailable
                        ? 'This variant is currently out of stock and cannot be ordered.'
                        : 'This item is no longer in the live catalogue and was removed from pricing.'}
                      {info?.productSlug && (
                        <>
                          {' '}
                          <Link href={`/shop/${info.productSlug}`}>See the product</Link> to pick an available variant.
                        </>
                      )}
                    </p>
                  </div>
                  <CartRemoveButton variantId={l.variantId} label={info?.label ?? 'item'} />
                </article>
              );
            })}

            {priced.lines.length === 0 && staleLines.length > 0 && (
              <div className="empty-state">
                <p>Nothing in your bag can be ordered right now.</p>
                <p style={{ marginTop: 16 }}>
                  <Link className="btn" href="/shop">
                    Shop All
                  </Link>
                </p>
              </div>
            )}
          </div>

          {priced.lines.length > 0 && (
            <aside className="cart-summary" aria-label="Order summary">
              <h2>Summary</h2>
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
                <div className="summary-total">
                  <dt>Total</dt>
                  <dd className="price">{formatINR(priced.totalPaise)}</dd>
                </div>
              </dl>
              <p className="muted" style={{ fontSize: 13 }}>
                {priced.shippingPaise === 0 && priced.lines.length > 0
                  ? 'Shipping is free on this order.'
                  : `Add ${formatINR(priced.amountToFreeShippingPaise)} more for free shipping.`}{' '}
                {config.gstRateBps === 0 ? 'Taxes included in prices.' : ''}
              </p>
              <CouponForm
                appliedCode={priced.discountPaise > 0 && coupon ? coupon.code : appliedCode && !couponNotice ? appliedCode : null}
                appliedDiscountPaise={priced.discountPaise}
              />
              <p style={{ marginTop: 20 }}>
                <Link className="btn btn--block" href="/checkout">
                  Proceed to Checkout
                </Link>
              </p>
              <p style={{ marginTop: 10 }}>
                <Link className="btn btn--text" href="/shop">
                  Continue shopping
                </Link>
              </p>
              <p className="muted" style={{ fontSize: 13 }}>
                Your bag is saved on this device for 30 days. Final totals are confirmed at secure checkout.
              </p>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

function CartQtyOnly({ variantId, qty, maxQty, name }: { variantId: string; qty: number; maxQty: number; name: string }) {
  // Single-variant lines still get the full controls via a one-variant list.
  return (
    <CartLineControls
      productSlug=""
      productName={name}
      imageUrl={null}
      currentVariantId={variantId}
      qty={qty}
      maxQty={maxQty}
      variants={[
        {
          variantId,
          sku: '',
          supplierSku: '',
          label: name,
          size: null,
          color: null,
          unitPricePaise: null,
          compareAtPaise: null,
          availability: 'IN_STOCK',
          inventoryQty: maxQty < 99 ? maxQty : null,
          attributes: {},
          imageUrl: null,
        },
      ]}
    />
  );
}
