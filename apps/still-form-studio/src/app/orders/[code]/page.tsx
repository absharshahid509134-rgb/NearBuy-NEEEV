import Link from 'next/link';
import { isDbConfigured } from '@/lib/catalogue';
import { formatINR } from '@/lib/money';

export const dynamic = 'force-dynamic';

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
      <>
        <h1>Order {code}</h1>
        <p className="notice" role="status">
          Order lookup activates once the database is configured. Keep this code — it is your
          reference for tracking and support.
        </p>
        <p><Link href="/shop">Continue shopping →</Link></p>
      </>
    );
  }

  const { prisma } = await import('@/lib/prisma');
  const order = await prisma.order.findUnique({
    where: { code },
    include: { items: true, payment: true, podFulfilment: true },
  });

  if (!order || (email && order.email.toLowerCase() !== email.toLowerCase())) {
    return (
      <>
        <h1>Order not found</h1>
        <p>We could not find order <strong>{code}</strong> with the email provided. Check the code in
        your confirmation and try again, or contact support.</p>
        <p><Link href="/shop">Continue shopping →</Link></p>
      </>
    );
  }

  return (
    <>
      <h1>Order {order.code}</h1>
      <p className="muted">Placed for {order.email} · Status: <strong>{order.status.replaceAll('_', ' ')}</strong> · Payment: <strong>{order.paymentStatus.replaceAll('_', ' ')}</strong></p>
      {order.paymentStatus === 'PENDING_PROVIDER' && (
        <p className="notice" role="status">Online payment opens at launch — this order is reserved, not yet paid. We will email payment instructions once checkout goes live with Razorpay.</p>
      )}
      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th></tr></thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id}>
              <td>{i.productName}{i.variantLabel ? ` (${i.variantLabel})` : ''}</td>
              <td>{i.qty}</td>
              <td>{formatINR(i.unitPricePaise * i.qty)}</td>
            </tr>
          ))}
          <tr><td>Shipping</td><td>—</td><td>{order.shippingPaise === 0 ? 'Free' : formatINR(order.shippingPaise)}</td></tr>
          <tr><td><strong>Total</strong></td><td>—</td><td><strong>{formatINR(order.totalPaise)}</strong></td></tr>
        </tbody>
      </table>
      {order.podFulfilment && (
        <p className="muted">Print fulfilment: {order.podFulfilment.status.replaceAll('_', ' ')}
          {order.podFulfilment.trackingCode ? ` · ${order.podFulfilment.trackingCode}` : ''}</p>
      )}
    </>
  );
}
