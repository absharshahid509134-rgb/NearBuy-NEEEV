import Link from 'next/link';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export const dynamic = 'force-dynamic';

function timelineSteps(status: string, paymentStatus: string, podStatus?: string, paymentMethod?: string) {
  const paid = paymentStatus === 'PAID' || paymentStatus === 'AUTHORIZED';
  const inProduction = podStatus === 'IN_PRODUCTION' || podStatus === 'SUBMITTED';
  const shipped = podStatus === 'SHIPPED' || ['SHIPPED', 'DELIVERED'].includes(status);
  const delivered = status === 'DELIVERED' || podStatus === 'DELIVERED';
  return [
    { label: 'Order received', note: 'We have your details', done: true },
    { label: 'Payment', note: paid ? 'Confirmed' : paymentMethod === 'COD' ? 'Pay at delivery' : 'Pending online payment', done: paid },
    { label: 'Printing', note: inProduction ? 'In production with our print partner' : 'Starts after payment', done: inProduction },
    { label: 'Shipped', note: shipped ? 'On its way to you' : 'Awaiting dispatch', done: shipped },
    { label: 'Delivered', note: delivered ? 'With you — enjoy quietly' : 'Not yet', done: delivered },
  ];
}

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ email?: string }>;
}) {
  const { code } = await params;
  const { email } = await searchParams;

  if (!isDbConfigured()) {
    return (
      <div className="wrap">
        <header className="page-head">
          <h1>Order {code}</h1>
          <p className="lede">Order tracking activates once the database is configured. Keep this code — it is your reference for tracking and support.</p>
        </header>
        <p><Link className="btn btn--outline" href="/shop">Continue shopping</Link></p>
      </div>
    );
  }

  const { prisma } = await import('@/lib/prisma');
  const order = await prisma.order.findUnique({
    where: { code },
    include: { items: true, payment: true, podFulfilment: true },
  });

  if (!order || (email && order.email.toLowerCase() !== email.toLowerCase())) {
    return (
      <div className="wrap">
        <header className="page-head"><h1>Order not found</h1></header>
        <p>We could not find order <strong>{code}</strong> with the email provided. Check the code in your confirmation and try again, or write to us.</p>
        <p style={{ marginTop: 20 }}><Link className="btn btn--outline" href="/track">Try tracking again</Link></p>
      </div>
    );
  }

  const steps = timelineSteps(order.status, order.paymentStatus, order.podFulfilment?.status, order.paymentMethod);

  return (
    <div className="wrap">
      <header className="page-head">
        <p className="breadcrumbs"><Link href="/track">Track Order</Link> · {order.code}</p>
        <h1>Order {order.code}</h1>
        <p className="lede">
          Placed for {order.email} · Status: <strong>{order.status.replaceAll('_', ' ')}</strong> · Payment:{' '}
          <strong>{order.paymentStatus.replaceAll('_', ' ')}</strong>
        </p>
      </header>

      {order.paymentStatus === 'PENDING_PROVIDER' && (
        <p className="notice" role="status">
          Online payment opens at launch — this order is reserved, not yet paid. We will email payment
          instructions once checkout goes live with Razorpay.
        </p>
      )}

      <h2 style={{ fontSize: 26 }}>Progress</h2>
      <ol className="timeline" aria-label="Order progress">
        {steps.map((step) => (
          <li key={step.label} className={`timeline__step${step.done ? ' is-done' : ''}`}>
            <b>{step.label}</b>
            <span>{step.note}</span>
          </li>
        ))}
      </ol>

      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id}>
              <td>{i.productName}{i.variantLabel ? ` (${i.variantLabel})` : ''}</td>
              <td>{i.qty}</td>
              <td className="price">{formatINR(i.unitPricePaise * i.qty)}</td>
            </tr>
          ))}
          {order.discountPaise > 0 && (
            <tr><td>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</td><td>—</td><td className="price">− {formatINR(order.discountPaise)}</td></tr>
          )}
          <tr><td>Shipping</td><td>—</td><td className="price">{order.shippingPaise === 0 ? 'Free' : formatINR(order.shippingPaise)}</td></tr>
          {order.taxPaise > 0 && (
            <tr><td>Taxes</td><td>—</td><td className="price">{formatINR(order.taxPaise)}</td></tr>
          )}
          {order.codFeePaise > 0 && (
            <tr><td>COD fee</td><td>—</td><td className="price">{formatINR(order.codFeePaise)}</td></tr>
          )}
          <tr><td><strong>Total ({order.paymentMethod === 'COD' ? 'pay at delivery' : 'incl. taxes as priced'})</strong></td><td>—</td><td className="price"><strong>{formatINR(order.totalPaise)}</strong></td></tr>
        </tbody>
      </table>

      <p className="muted" style={{ marginTop: 16 }}>
        Delivery to {order.city}, {order.state} {order.pincode}.
        {order.podFulfilment?.trackingCode ? ` Tracking: ${order.podFulfilment.trackingCode}.` : ''}
        {' '}Questions? <Link href="/contact">Contact us</Link> with your order code.
      </p>
    </div>
  );
}
