'use client';

/**
 * One-page checkout form (Phase 6): customer information, Indian delivery
 * address, coupon and payment method — with client validation mirroring the
 * server rules, a stable Idempotency-Key across retries, and explicit
 * loading / error / payment / success states.
 *
 * Security: this form never sends prices or totals. The server reprices
 * everything; Razorpay is opened only with server-issued ids, and its
 * callback is verified server-side before anything is marked paid.
 */
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clearCartCookie, clearCouponCookie } from '@/lib/cart-client';
import { openRazorpayCheckout, type RazorpaySuccessPayload } from '@/lib/razorpay-client';
import {
  INDIAN_STATES,
  firstCheckoutError,
  validateCheckout,
  type FieldErrors,
  type PaymentMethod,
} from '@/lib/validation';
import { codAvailableFor, type StoreConfig } from '@/lib/store-config';

type Phase = 'idle' | 'submitting' | 'awaiting-payment' | 'verifying' | 'done';

interface CheckoutFormProps {
  /** True when checkout cannot accept orders yet (db/payment integrations pending). */
  disabled: boolean;
  razorpayAvailable: boolean;
  codConfig: Pick<StoreConfig, 'codEnabled' | 'codFeePaise' | 'codMaxOrderPaise' | 'codExcludedPinPrefixes'>;
  codFulfilmentReady: boolean;
  /** Current server-priced total (without COD fee) — display + COD cap hint only. */
  totalPaise: number;
  totalLabel: string;
  initialCouponCode: string;
}

interface CheckoutResponse {
  code?: string;
  email?: string;
  paymentMethod?: PaymentMethod;
  paymentPending?: boolean;
  duplicate?: boolean;
  error?: string;
  fieldErrors?: FieldErrors;
  payment?: { keyId: string; providerOrderId: string; amountPaise: number; orderCode: string };
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `ck-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

const EMPTY = {
  name: '',
  email: '',
  phone: '',
  houseFlat: '',
  streetArea: '',
  landmark: '',
  city: '',
  state: '',
  pincode: '',
  country: 'India',
  couponCode: '',
};

export function CheckoutForm(props: CheckoutFormProps) {
  const router = useRouter();
  const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());
  const [values, setValues] = useState({ ...EMPTY, couponCode: props.initialCouponCode });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(props.razorpayAvailable ? 'RAZORPAY' : 'COD');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [placedCode, setPlacedCode] = useState<string | null>(null);

  const busy = phase === 'submitting' || phase === 'awaiting-payment' || phase === 'verifying' || phase === 'done';
  const codMaster = props.codConfig.codEnabled && props.codFulfilmentReady;
  const codForPin = codMaster
    ? codAvailableFor(
        { ...props.codConfig, shippingFeePaise: 0, freeShippingThresholdPaise: 0, gstRateBps: 0, gstPricesIncludeTax: true },
        { pincode: values.pincode, totalPaise: props.totalPaise + props.codConfig.codFeePaise, fulfilmentReady: props.codFulfilmentReady },
      )
    : false;

  function set(field: keyof typeof EMPTY, value: string) {
    setValues((v) => ({ ...v, [field]: value }));
    setFieldErrors((e) => ({ ...e, [field]: undefined }));
  }

  function finishSuccess(code: string, email: string) {
    clearCartCookie();
    clearCouponCookie();
    setPhase('done');
    router.push(`/orders/${encodeURIComponent(code)}?email=${encodeURIComponent(email)}`);
  }

  async function resumeRazorpayPayment(code: string, email: string, customer: { name: string; phone: string }) {
    setPhase('awaiting-payment');
    const res = await fetch('/api/payments/razorpay/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, email }),
    });
    const body = (await res.json().catch(() => ({}))) as CheckoutResponse & { error?: string };
    if (!res.ok || !body.payment) {
      throw new Error(body.error || 'Could not restart payment. Please try again from your order page.');
    }
    openModal(body.payment, code, email, customer);
  }

  function openModal(
    payment: NonNullable<CheckoutResponse['payment']>,
    code: string,
    email: string,
    customer: { name: string; phone: string },
  ) {
    setPhase('awaiting-payment');
    void openRazorpayCheckout({
      keyId: payment.keyId,
      providerOrderId: payment.providerOrderId,
      amountPaise: payment.amountPaise,
      orderCode: code,
      customer: { name: customer.name, email, phone: customer.phone },
      onSuccess: (payload: RazorpaySuccessPayload) => {
        void verifyPayment(code, email, payload);
      },
      onDismiss: () => {
        setPhase('idle');
        setPlacedCode(code);
        setBannerError(
          'Payment window closed — no payment was taken. Your order is reserved: submit again to retry payment, or open the order page to pay later.',
        );
      },
      onError: (message) => {
        setPhase('idle');
        setPlacedCode(code);
        setBannerError(message);
      },
    });
  }

  async function verifyPayment(code: string, email: string, payload: RazorpaySuccessPayload) {
    setPhase('verifying');
    try {
      const res = await fetch('/api/payments/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, email, ...payload }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error || 'Payment verification failed. If money left your account, write to us with your order code.');
      finishSuccess(code, email);
    } catch (err) {
      setPhase('idle');
      setPlacedCode(code);
      setBannerError(err instanceof Error ? err.message : 'Payment verification failed. Please retry from your order page.');
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || props.disabled) return;
    setBannerError(null);

    const { values: clean, errors } = validateCheckout({ ...values, paymentMethod });
    setFieldErrors(errors);
    const first = firstCheckoutError(errors);
    if (first) {
      setBannerError(first);
      return;
    }
    if (paymentMethod === 'COD' && !codForPin) {
      setBannerError('Cash on Delivery is not available for this PIN code or order value. Please pay online.');
      return;
    }

    setPhase('submitting');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKeyRef.current,
        },
        body: JSON.stringify({ ...clean, paymentMethod }),
      });
      const body = (await res.json().catch(() => ({}))) as CheckoutResponse;
      if (!res.ok) {
        if (body.fieldErrors) setFieldErrors(body.fieldErrors);
        throw new Error(body.error || `Checkout failed (${res.status}). Please try again.`);
      }
      if (!body.code || !body.email) throw new Error('Checkout did not return an order. Please try again.');

      // COD placed, or an idempotent replay of a COD order.
      if (paymentMethod === 'COD' || body.paymentMethod === 'COD') {
        finishSuccess(body.code, body.email);
        return;
      }

      // Online payment: open the modal with the server-issued payment order.
      if (body.payment) {
        openModal(body.payment, body.code, body.email, { name: clean.name, phone: clean.phone });
        return;
      }

      // Order exists but the provider call failed earlier (or duplicate
      // replay): fetch/refresh the payment order, then open the modal.
      await resumeRazorpayPayment(body.code, body.email, { name: clean.name, phone: clean.phone });
    } catch (err) {
      setPhase('idle');
      setBannerError(err instanceof Error ? err.message : 'Checkout failed. Please try again.');
    }
  }

  const fieldError = (name: keyof FieldErrors) =>
    fieldErrors[name] ? <span className="field-error" role="alert">{fieldErrors[name]}</span> : null;

  const inputProps = (name: keyof typeof EMPTY) => ({
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(name, e.target.value),
    disabled: props.disabled || phase === 'done',
    'aria-invalid': fieldErrors[name] ? true : undefined,
  });

  const statusText =
    phase === 'submitting'
      ? 'Placing your order…'
      : phase === 'awaiting-payment'
        ? 'Waiting for payment in the secure Razorpay window…'
        : phase === 'verifying'
          ? 'Confirming your payment…'
          : phase === 'done'
            ? 'Order placed — taking you to confirmation…'
            : null;

  return (
    <form onSubmit={onSubmit} noValidate>
      <section className="checkout-section" aria-labelledby="co-customer">
        <h2 id="co-customer">Customer information</h2>
        <div className="form-grid">
          <label>
            Full name<span className="req"> *</span>
            <input {...inputProps('name')} autoComplete="name" placeholder="e.g. Asha Rao" />
            {fieldError('name')}
          </label>
          <label>
            Mobile number<span className="req"> *</span>
            <input
              {...inputProps('phone')}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="10-digit mobile"
              onChange={(e) => set('phone', e.target.value)}
            />
            {fieldError('phone')}
          </label>
        </div>
        <label>
          Email address<span className="req"> *</span>
          <input {...inputProps('email')} type="email" autoComplete="email" placeholder="you@example.com" />
          {fieldError('email')}
        </label>
      </section>

      <section className="checkout-section" aria-labelledby="co-delivery">
        <h2 id="co-delivery">Delivery address</h2>
        <div className="form-grid">
          <label>
            House / flat number<span className="req"> *</span>
            <input {...inputProps('houseFlat')} autoComplete="address-line1" placeholder="Flat 4B, Sunshine Apartments" />
            {fieldError('houseFlat')}
          </label>
          <label>
            PIN code<span className="req"> *</span>
            <input
              {...inputProps('pincode')}
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              placeholder="560001"
              onChange={(e) => set('pincode', e.target.value.replace(/[^\d]/g, ''))}
            />
            {fieldError('pincode')}
          </label>
        </div>
        <label>
          Street / area<span className="req"> *</span>
          <input {...inputProps('streetArea')} autoComplete="address-line2" placeholder="MG Road, near Cubbon Park" />
          {fieldError('streetArea')}
        </label>
        <div className="form-grid">
          <label>
            Landmark (optional)
            <input {...inputProps('landmark')} placeholder="e.g. Opposite City Mall" />
            {fieldError('landmark')}
          </label>
          <label>
            City<span className="req"> *</span>
            <input {...inputProps('city')} autoComplete="address-level2" placeholder="Bengaluru" />
            {fieldError('city')}
          </label>
        </div>
        <div className="form-grid">
          <label>
            State<span className="req"> *</span>
            <select
              value={values.state}
              onChange={(e) => {
                set('state', e.target.value);
              }}
              disabled={props.disabled || phase === 'done'}
              autoComplete="address-level1"
              aria-invalid={fieldErrors.state ? true : undefined}
            >
              <option value="">Select state</option>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {fieldError('state')}
          </label>
          <label>
            Country<span className="req"> *</span>
            <input value="India" disabled readOnly aria-readonly="true" />
          </label>
        </div>
      </section>

      <section className="checkout-section" aria-labelledby="co-coupon">
        <h2 id="co-coupon">Coupon</h2>
        <label>
          Coupon code (optional)
          <input
            {...inputProps('couponCode')}
            placeholder="e.g. WELCOME10"
            autoComplete="off"
            onChange={(e) => set('couponCode', e.target.value.toUpperCase())}
          />
          {fieldError('couponCode')}
        </label>
        <p className="muted" style={{ fontSize: 13 }}>
          Discounts are verified and priced on the server at checkout.
        </p>
      </section>

      <section className="checkout-section" aria-labelledby="co-payment">
        <h2 id="co-payment">Payment method</h2>
        <div className="payment-options" role="radiogroup" aria-label="Payment method">
          <label className={`payment-option${paymentMethod === 'RAZORPAY' ? ' is-selected' : ''}`}>
            <input
              type="radio"
              name="paymentMethod"
              value="RAZORPAY"
              checked={paymentMethod === 'RAZORPAY'}
              disabled={props.disabled || !props.razorpayAvailable}
              onChange={() => setPaymentMethod('RAZORPAY')}
            />
            <span>
              <strong>Pay online (Razorpay)</strong>
              <small>{props.razorpayAvailable ? 'UPI, cards, netbanking & wallets — secure Razorpay checkout.' : 'Opens at launch — online payment is not configured yet.'}</small>
            </span>
          </label>
          {codMaster && (
            <label className={`payment-option${paymentMethod === 'COD' ? ' is-selected' : ''}`}>
              <input
                type="radio"
                name="paymentMethod"
                value="COD"
                checked={paymentMethod === 'COD'}
                disabled={props.disabled}
                onChange={() => setPaymentMethod('COD')}
              />
              <span>
                <strong>Cash on Delivery</strong>
                <small>
                  Pay at your door
                  {props.codConfig.codFeePaise > 0 ? ` (+ ${formatFee(props.codConfig.codFeePaise)} fee)` : ''}.
                  {values.pincode && !codForPin ? ' Not available for this PIN code / order value.' : ''}
                </small>
              </span>
            </label>
          )}
        </div>
        {fieldError('paymentMethod')}
        {!codMaster && (
          <p className="muted" style={{ fontSize: 13 }}>
            Cash on Delivery is not offered right now.
          </p>
        )}
      </section>

      {bannerError && (
        <p className="notice error" role="alert">
          {bannerError}
          {placedCode && (
            <>
              {' '}
              <a href={`/orders/${encodeURIComponent(placedCode)}?email=${encodeURIComponent(values.email.trim().toLowerCase())}`}>
                Open your order to retry payment →
              </a>
            </>
          )}
        </p>
      )}
      {statusText && (
        <p className="notice" role="status" aria-live="polite">
          {statusText}
        </p>
      )}

      <p style={{ marginTop: 24 }}>
        <button className="btn btn--block" type="submit" disabled={props.disabled || busy}>
          {phase === 'submitting'
            ? 'Placing order…'
            : phase === 'verifying'
              ? 'Confirming payment…'
              : paymentMethod === 'COD'
                ? 'Place order — pay at delivery'
                : `Place order & pay ${props.totalLabel}`}
        </button>
      </p>
      <p className="muted" style={{ fontSize: 13 }}>
        {paymentMethod === 'COD'
          ? 'We will confirm your order once placed. Please keep the order total ready at delivery.'
          : 'Nothing is charged until you complete payment in the secure Razorpay window.'}{' '}
        Your order is printed on demand after payment confirmation.
      </p>
    </form>
  );
}

function formatFee(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}
