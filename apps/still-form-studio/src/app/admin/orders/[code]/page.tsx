import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/admin-guard';
import { AdminShell } from '@/components/admin/AdminShell';
import { OrderActions } from '@/components/admin/OrderActions';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const session = await requireAdminPage();
  const { code } = await params;

  if (!isDbConfigured()) {
    return (
      <AdminShell session={session} active="orders" title={`Order ${code}`}>
        <p className="notice error" role="alert">Database not configured — order details cannot be loaded.</p>
      </AdminShell>
    );
  }

  const { prisma } = await import('@/lib/prisma');
  const order = await prisma.order.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      items: { include: { variant: { select: { sku: true } } } },
      payment: true,
      podFulfilment: true,
    },
  });
  if (!order) notFound();

  const customerHref = `/admin/customers/${encodeURIComponent(order.email)}`;

  return (
    <AdminShell session={session} active="orders" title={`Order ${order.code}`} intro={`Placed ${order.createdAt.toLocaleString('en-IN')} · ${order.status.replaceAll('_', ' ')}`}>
      <p style={{ marginBottom: 16 }}>
        <Link href="/admin/orders">← All orders</Link>
      </p>

      <div className="admin-columns admin-columns--wide">
        <div>
          <section className="checkout-section">
            <h2>Customer &amp; delivery</h2>
            <dl className="detail-list">
              <div><dt>Name</dt><dd>{order.name} · <Link href={customerHref}>Customer profile</Link></dd></div>
              <div><dt>Email</dt><dd>{order.email}</dd></div>
              <div><dt>Mobile</dt><dd>{order.phone}</dd></div>
              <div>
                <dt>Address</dt>
                <dd>
                  {order.houseFlat ?? order.addressLine1}
                  {order.streetArea ? <><br />{order.streetArea}</> : null}
                  {order.landmark ? <><br />Near {order.landmark}</> : null}
                  <br />{order.city}, {order.state} {order.pincode}
                  <br />{order.country}
                </dd>
              </div>
            </dl>
          </section>

          <section className="checkout-section">
            <h2>Items</h2>
            <table>
              <thead><tr><th>Product / variant</th><th>Supplier SKU</th><th>Qty</th><th>Unit</th><th>Line total</th></tr></thead>
              <tbody>
                {order.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.productName}
                      {i.variantLabel ? <><br /><span className="muted" style={{ fontSize: 13 }}>{i.variantLabel}</span></> : null}
                      {i.variant?.sku ? <><br /><span className="muted" style={{ fontSize: 13 }}>SKU {i.variant.sku}</span></> : null}
                    </td>
                    <td><code>{i.supplierSku}</code></td>
                    <td>{i.qty}</td>
                    <td className="price">{formatINR(i.unitPricePaise)}</td>
                    <td className="price">{formatINR(i.unitPricePaise * i.qty)}</td>
                  </tr>
                ))}
                <tr><td>Subtotal</td><td></td><td></td><td></td><td className="price">{formatINR(order.subtotalPaise)}</td></tr>
                {order.discountPaise > 0 && (
                  <tr><td>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</td><td></td><td></td><td></td><td className="price">− {formatINR(order.discountPaise)}</td></tr>
                )}
                <tr><td>Shipping</td><td></td><td></td><td></td><td className="price">{order.shippingPaise === 0 ? 'Free' : formatINR(order.shippingPaise)}</td></tr>
                {order.taxPaise > 0 && (
                  <tr><td>Taxes</td><td></td><td></td><td></td><td className="price">{formatINR(order.taxPaise)}</td></tr>
                )}
                {order.codFeePaise > 0 && (
                  <tr><td>COD fee</td><td></td><td></td><td></td><td className="price">{formatINR(order.codFeePaise)}</td></tr>
                )}
                <tr><td><strong>Total</strong></td><td></td><td></td><td></td><td className="price"><strong>{formatINR(order.totalPaise)}</strong></td></tr>
              </tbody>
            </table>
          </section>

          <section className="checkout-section">
            <h2>Payment &amp; fulfilment</h2>
            <dl className="detail-list">
              <div><dt>Method</dt><dd>{order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Razorpay (online)'}</dd></div>
              <div><dt>Payment status</dt><dd>{order.paymentStatus.replaceAll('_', ' ')}</dd></div>
              <div><dt>Provider</dt><dd>{order.payment?.provider ?? '—'}</dd></div>
              <div><dt>Provider order</dt><dd>{order.payment?.providerOrderId ?? '—'}</dd></div>
              <div><dt>Provider payment</dt><dd>{order.payment?.providerPaymentId ?? '—'}</dd></div>
              <div><dt>Fulfilment (Qikink)</dt><dd>{order.podFulfilment?.status.replaceAll('_', ' ') ?? '—'}</dd></div>
              <div><dt>Tracking / AWB</dt><dd>{order.podFulfilment?.trackingCode ?? '—'} / {order.podFulfilment?.awb ?? '—'}</dd></div>
              {order.cancelledAt && <div><dt>Cancelled</dt><dd>{order.cancelledAt.toLocaleString('en-IN')}{order.cancellationReason ? ` — ${order.cancellationReason}` : ''}</dd></div>}
              {order.refundRequested && (
                <div><dt>Refund requested</dt><dd>{order.refundRequestedAt?.toLocaleString('en-IN') ?? ''}{order.refundReason ? ` — ${order.refundReason}` : ''}</dd></div>
              )}
            </dl>
          </section>
        </div>

        <OrderActions
          code={order.code}
          status={order.status}
          paymentMethod={order.paymentMethod}
          paymentStatus={order.paymentStatus}
          podStatus={order.podFulfilment?.status ?? null}
          trackingCode={order.podFulfilment?.trackingCode ?? null}
          awb={order.podFulfilment?.awb ?? null}
          internalNotes={order.internalNotes}
          cancellationReason={order.cancellationReason}
          refundRequested={order.refundRequested}
          refundReason={order.refundReason}
        />
      </div>
    </AdminShell>
  );
}
