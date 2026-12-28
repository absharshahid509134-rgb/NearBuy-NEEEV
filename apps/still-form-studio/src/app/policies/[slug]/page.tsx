import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

const UPDATED = 'Last updated: December 2026';

const POLICIES: Record<string, { title: string; intro: string; body: React.ReactNode }> = {
  shipping: {
    title: 'Shipping Policy',
    intro: 'Every Still Form piece is printed to order. Here is how timing, shipping charges and delivery work across India.',
    body: (
      <>
        <h2>Printing time</h2>
        <p>Orders enter production after payment confirmation. Please allow <strong>5–7 business days</strong> for printing and quality-checking. Business days are Monday–Saturday, excluding public holidays.</p>
        <h2>Delivery time</h2>
        <p>After dispatch, delivery typically takes <strong>2–4 business days</strong> across India. Remote pincodes may take up to 7 business days. Total door-to-door time is usually 7–12 business days.</p>
        <h2>Shipping charges</h2>
        <ul>
          <li>Flat shipping: ₹79 per order.</li>
          <li><strong>Free shipping on orders over ₹999</strong> (subtotal after discounts).</li>
          <li>Charges are shown clearly at checkout before you pay — no surprises afterwards.</li>
        </ul>
        <h2>Tracking</h2>
        <p>Once your order ships, tracking details appear on the <Link href="/track">Track Order</Link> page and are shared with you on your checkout email.</p>
        <h2>Addresses &amp; delays</h2>
        <p>Please double-check your address, phone number and pincode at checkout. If a courier cannot reach you after reasonable attempts, or an address is incorrect, re-delivery or re-shipping charges may apply. Weather, festivals and courier network issues can occasionally add a day or two — thank you for your patience.</p>
        <h2>Shipping coverage</h2>
        <p>We currently ship within India only.</p>
      </>
    ),
  },
  returns: {
    title: 'Return & Refund Policy',
    intro: 'Because every piece is printed to order for you, our return policy focuses on making things right when something arrives damaged, misprinted or wrong.',
    body: (
      <>
        <h2>Our promise</h2>
        <p>If your order arrives damaged, misprinted, defective, or different from what you ordered, we will reprint it or refund it in full. You should not have to keep something we made incorrectly.</p>
        <h2>How to raise a return</h2>
        <ul>
          <li>Write to <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> or use the <Link href="/contact">contact page</Link> within <strong>14 days of delivery</strong>.</li>
          <li>Include your order code (SF-…) and clear photographs of the item and any packaging damage.</li>
          <li>We usually respond within 1–2 business days.</li>
        </ul>
        <h2>What happens next</h2>
        <ul>
          <li><strong>Print defect, damage or wrong item:</strong> we reprint a replacement (free) or refund the item price, as you prefer. For defects visible in photographs, no return shipment is needed.</li>
          <li><strong>Items we ask you to return:</strong> we share prepaid return instructions; refunds are processed within 5–7 business days of receiving the item.</li>
          <li><strong>Refunds</strong> go to your original payment method. Shipping charges are refunded in full for defective or wrong items.</li>
        </ul>
        <h2>Change of mind &amp; size exchanges</h2>
        <p>Printed-to-order pieces cannot be restocked, so change-of-mind returns and size exchanges are limited. If you ordered the wrong size, write to us before printing begins and we will do our best to adjust the order. Once printing has started, we may still offer a partial credit — ask us, we are reasonable people.</p>
        <h2>Non-returnable</h2>
        <ul>
          <li>Items damaged by washing, wear or misuse after delivery.</li>
          <li>Pieces with damage reported more than 14 days after delivery without photographs.</li>
        </ul>
        <h2>Cancellations</h2>
        <p>Write to us as soon as possible with your order code. If printing has not begun, we will cancel and refund in full. Once printing has begun, the order can no longer be cancelled.</p>
      </>
    ),
  },
  privacy: {
    title: 'Privacy Policy',
    intro: 'Still Form Studio sells through this website. This policy explains, in plain language, what personal information we collect and how we use it.',
    body: (
      <>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Order details:</strong> name, email, phone, delivery address and order contents — needed to print and deliver your order.</li>
          <li><strong>Payment details:</strong> processed securely by our payment provider (Razorpay). We never see or store your full card or UPI credentials.</li>
          <li><strong>Messages:</strong> anything you send us through the contact page or email.</li>
          <li><strong>Technical basics:</strong> standard, privacy-respecting information needed to run and secure the site (such as your bag contents stored in your browser).</li>
        </ul>
        <h2>How we use it</h2>
        <ul>
          <li>To print, ship and support your orders, and to respond to your messages.</li>
          <li>To send order updates (confirmation, dispatch, delivery) to your checkout email.</li>
          <li>Only with your permission: to send our occasional studio notes if you join the mailing list. Unsubscribe anytime.</li>
        </ul>
        <h2>Who we share it with</h2>
        <p>Only the partners needed to fulfil your order: our print partner (your design, size and delivery details), courier partners (name, address, phone), and our payment provider (payment details). We do not sell your personal information.</p>
        <h2>Your rights</h2>
        <p>You may ask us to access, correct or delete your personal information, or to stop marketing messages at any time. Write to <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> and we will respond within a reasonable period, in line with India’s Digital Personal Data Protection Act, 2023.</p>
        <h2>Cookies &amp; local storage</h2>
        <p>We use a small amount of browser storage to remember your bag and keep the site working. We do not use advertising trackers.</p>
        <h2>Changes</h2>
        <p>If this policy changes in a material way, we will update this page and note the date above.</p>
      </>
    ),
  },
  terms: {
    title: 'Terms & Conditions',
    intro: 'The terms that apply when you browse and buy from Still Form Studio. Please read them once — they are short and written to be understood.',
    body: (
      <>
        <h2>About these terms</h2>
        <p>By using this website and placing an order, you agree to these Terms &amp; Conditions and to the policies linked below. Still Form Studio is operated in India; these terms are governed by Indian law.</p>
        <h2>Products &amp; print-on-demand</h2>
        <ul>
          <li>Every item is printed to order after payment confirmation. Colours may vary slightly between screen and print.</li>
          <li>Product photographs and mock-ups are illustrative; the printed piece is the product.</li>
          <li>We may retire or adjust designs without notice; orders already placed are honoured as confirmed.</li>
        </ul>
        <h2>Prices &amp; payment</h2>
        <ul>
          <li>Prices are in Indian Rupees (INR) and include taxes (MRP), unless stated otherwise.</li>
          <li>Shipping is shown at checkout before payment.</li>
          <li>Payments are processed securely by our payment provider. An order is confirmed once payment succeeds; if payment fails, no order is placed and nothing is charged by us.</li>
        </ul>
        <h2>Orders &amp; fulfilment</h2>
        <ul>
          <li>Printing timelines and delivery estimates are in our <Link href="/policies/shipping">Shipping Policy</Link>.</li>
          <li>If an item cannot be printed or fulfilled, we will contact you to offer an alternative or a full refund.</li>
        </ul>
        <h2>Returns &amp; refunds</h2>
        <p>Returns, replacements and refunds are governed by our <Link href="/policies/returns">Return &amp; Refund Policy</Link>, which forms part of these terms.</p>
        <h2>Fair use</h2>
        <ul>
          <li>Please use accurate details at checkout (name, address, phone, email) so your order can reach you.</li>
          <li>Coupon codes are single-use per customer unless stated otherwise, and may not be combined beyond displayed limits.</li>
          <li>We may cancel orders that appear fraudulent or abusive, with a full refund.</li>
        </ul>
        <h2>Intellectual property</h2>
        <p>All designs, text and visuals on this website belong to Still Form Studio (or are licensed to us) and may not be reproduced for commercial use without permission.</p>
        <h2>Liability</h2>
        <p>Nothing in these terms limits liability that cannot be limited under Indian law. Subject to that, our liability for any order is limited to the amount you paid for that order.</p>
        <h2>Contact</h2>
        <p>Questions about these terms: <a href="mailto:hello@stillform.studio">hello@stillform.studio</a> · <Link href="/contact">Contact page</Link>.</p>
      </>
    ),
  },
};

const NAV = [
  { slug: 'shipping', label: 'Shipping' },
  { slug: 'returns', label: 'Returns & Refunds' },
  { slug: 'privacy', label: 'Privacy' },
  { slug: 'terms', label: 'Terms' },
];

export function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return params.then(({ slug }) => {
    const policy = POLICIES[slug];
    return policy
      ? { title: policy.title, description: `Still Form Studio — ${policy.title}. ${policy.intro}` }
      : { title: 'Policy' };
  });
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) notFound();

  return (
    <div className="wrap">
      <header className="page-head">
        <nav className="policy-nav" aria-label="Policies">
          {NAV.map((item) => (
            <Link
              key={item.slug}
              href={`/policies/${item.slug}`}
              aria-current={item.slug === slug ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <h1>{policy.title}</h1>
        <p className="lede">{policy.intro}</p>
      </header>
      <article className="prose">
        <p className="updated">{UPDATED}</p>
        {policy.body}
      </article>
    </div>
  );
}
