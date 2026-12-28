'use client';

/**
 * Admin order operations (Phase 9): status transitions (server-validated),
 * Qikink fulfilment status + tracking/AWB, private notes, cancellation
 * reason and refund-request tracking. STAFF and ADMIN may use these; the
 * API enforces the transition rules and audit-logs every change.
 */
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { nextOrderStatuses, POD_STATUSES } from '@/lib/admin-utils';

interface OrderActionsProps {
  code: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  podStatus: string | null;
  trackingCode: string | null;
  awb: string | null;
  internalNotes: string | null;
  cancellationReason: string | null;
  refundRequested: boolean;
  refundReason: string | null;
}

export function OrderActions(props: OrderActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState('');
  const [cancelReason, setCancelReason] = useState(props.cancellationReason ?? '');
  const [podStatus, setPodStatus] = useState(props.podStatus ?? 'NOT_SUBMITTED');
  const [trackingCode, setTrackingCode] = useState(props.trackingCode ?? '');
  const [awb, setAwb] = useState(props.awb ?? '');
  const [notes, setNotes] = useState(props.internalNotes ?? '');
  const [refundRequested, setRefundRequested] = useState(props.refundRequested);
  const [refundReason, setRefundReason] = useState(props.refundReason ?? '');

  const nextStatuses = nextOrderStatuses(props.status, props.paymentMethod);

  async function send(body: Record<string, unknown>, okMessage: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(props.code)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      setNotice(okMessage);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice" role="status">{notice}</p>}

      <section className="checkout-section">
        <h2>Order status</h2>
        <p className="muted" style={{ fontSize: 14 }}>
          Current: <strong>{props.status.replaceAll('_', ' ')}</strong> · Payment {props.paymentStatus.replaceAll('_', ' ')}
          {props.paymentMethod === 'COD' ? ' · Cash on Delivery (marked collected on delivery)' : ''}
        </p>
        {nextStatuses.length === 0 ? (
          <p className="muted">No further transitions from this status.</p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!nextStatus) return;
              const body: Record<string, unknown> = { status: nextStatus };
              if (nextStatus === 'CANCELLED') body.cancellationReason = cancelReason;
              if (nextStatus === 'REFUND_PENDING') body.refundReason = refundReason;
              void send(body, `Order moved to ${nextStatus.replaceAll('_', ' ')}.`);
            }}
          >
            <div className="form-grid">
              <label>Move to
                <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} required>
                  <option value="">Select next status…</option>
                  {nextStatuses.map((s) => (
                    <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </label>
              {nextStatus === 'CANCELLED' && (
                <label>Cancellation reason
                  <input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Recorded on the order" />
                </label>
              )}
              {nextStatus === 'REFUND_PENDING' && (
                <label>Refund reason
                  <input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Why a refund is being processed" />
                </label>
              )}
            </div>
            <button className="btn btn--sm" type="submit" disabled={busy || !nextStatus}>
              {busy ? 'Updating…' : 'Update status'}
            </button>
          </form>
        )}
        <form
          style={{ marginTop: 16 }}
          onSubmit={(e) => {
            e.preventDefault();
            void send({ refundRequested, refundReason }, 'Refund tracking updated.');
          }}
        >
          <label className="admin-check">
            <input type="checkbox" checked={refundRequested} onChange={(e) => setRefundRequested(e.target.checked)} />
            Customer has requested a refund
          </label>
          <label>Refund reason
            <input value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="e.g. damaged on arrival" />
          </label>
          <button className="btn btn--outline btn--sm" type="submit" disabled={busy}>Save refund tracking</button>
        </form>
      </section>

      <section className="checkout-section">
        <h2>Qikink fulfilment &amp; tracking</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send({ podStatus, trackingCode: trackingCode || null, awb: awb || null }, 'Fulfilment details saved.');
          }}
        >
          <div className="form-grid">
            <label>Fulfilment status
              <select value={podStatus} onChange={(e) => setPodStatus(e.target.value)}>
                {POD_STATUSES.map((s) => (
                  <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>
                ))}
              </select>
            </label>
            <label>Tracking code
              <input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} placeholder="Courier tracking ID" />
            </label>
          </div>
          <label>AWB number
            <input value={awb} onChange={(e) => setAwb(e.target.value)} placeholder="Air waybill number" />
          </label>
          <button className="btn btn--outline btn--sm" type="submit" disabled={busy}>Save fulfilment</button>
        </form>
      </section>

      <section className="checkout-section">
        <h2>Private notes</h2>
        <p className="muted" style={{ fontSize: 13 }}>Visible only inside admin — never shown to the customer.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send({ internalNotes: notes }, 'Private notes saved.');
          }}
        >
          <label>Internal notes
            <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} placeholder="e.g. Called customer 12 Jan — address confirmed." />
          </label>
          <button className="btn btn--outline btn--sm" type="submit" disabled={busy}>Save notes</button>
        </form>
      </section>
    </div>
  );
}
