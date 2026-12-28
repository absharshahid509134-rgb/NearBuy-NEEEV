import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function AccountPage() {
  return (
    <div className="wrap">
      <header className="page-head">
        <h1>My Account</h1>
        <p className="lede">
          Customer accounts — saved addresses, faster checkout and order history in one place —
          open at launch. Until then, everything below works without an account.
        </p>
      </header>

      <div className="account-grid">
        <section className="account-card">
          <h3>Track an order</h3>
          <p className="muted">Use your order code (for example SF-ABC123) and checkout email to see printing and delivery progress.</p>
          <p style={{ marginTop: 16 }}><Link className="btn btn--outline" href="/track">Track Order</Link></p>
        </section>
        <section className="account-card">
          <h3>Your bag</h3>
          <p className="muted">Your bag is saved in this browser, so it will be here when you return.</p>
          <p style={{ marginTop: 16 }}><Link className="btn btn--outline" href="/cart">View Bag</Link></p>
        </section>
        <section className="account-card">
          <h3>Need help?</h3>
          <p className="muted">Questions about sizing, timelines or an order? Write to us — a human replies.</p>
          <p style={{ marginTop: 16 }}><Link className="btn btn--outline" href="/contact">Contact Us</Link></p>
        </section>
        <section className="account-card">
          <h3>Policies, clearly</h3>
          <p className="muted">Shipping timelines, returns for printed-to-order pieces, privacy and terms — in plain language.</p>
          <p style={{ marginTop: 16 }}>
            <Link className="link-arrow" href="/policies/shipping">Shipping</Link>{' · '}
            <Link className="link-arrow" href="/policies/returns">Returns</Link>{' · '}
            <Link className="link-arrow" href="/policies/privacy">Privacy</Link>
          </p>
        </section>
      </div>
    </div>
  );
}
