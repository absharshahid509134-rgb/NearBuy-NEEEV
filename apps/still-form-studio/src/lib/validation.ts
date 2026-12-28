/**
 * Indian checkout validation (Phase 6) — pure, shared by client and server.
 *
 * The server ALWAYS re-validates with these functions; client checks exist
 * only for fast, friendly feedback. Nothing here logs or persists input.
 */

export const INDIAN_STATES: string[] = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const STATE_ALIASES: Record<string, string> = {
  orissa: 'Odisha',
  pondicherry: 'Puducherry',
  uttaranchal: 'Uttarakhand',
  'nct of delhi': 'Delhi',
  'new delhi': 'Delhi',
  'j&k': 'Jammu and Kashmir',
  dadra: 'Dadra and Nagar Haveli and Daman and Diu',
};

/** Canonical state name for free-text input, or null when not a recognised Indian state/UT. */
export function canonicalIndianState(input: string): string | null {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  const exact = INDIAN_STATES.find((s) => s.toLowerCase() === lower);
  if (exact) return exact;
  return STATE_ALIASES[lower] ?? null;
}

/**
 * Normalise an Indian mobile to the bare 10-digit form.
 * Accepts "+91 98765 43210", "919876543210", "09876543210", spaces/hyphens.
 * Returns null when the result is not a valid Indian mobile (starts 6–9).
 */
export function normalizeIndianMobile(input: string): string | null {
  if (!input) return null;
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function isValidIndianMobile(input: string): boolean {
  return normalizeIndianMobile(input) != null;
}

/** Indian PIN: exactly 6 digits, first digit 1–9 (no leading zero in the postal system). */
export function normalizePincode(input: string): string | null {
  const digits = input.replace(/\s/g, '');
  return /^[1-9]\d{5}$/.test(digits) ? digits : null;
}

export function isValidPincode(input: string): boolean {
  return normalizePincode(input) != null;
}

export function isValidEmail(input: string): boolean {
  const v = input.trim();
  return v.length >= 3 && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

export type PaymentMethod = 'RAZORPAY' | 'COD';

export interface CheckoutFormValues {
  name: string;
  email: string;
  phone: string;
  houseFlat: string;
  streetArea: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  paymentMethod: PaymentMethod;
  couponCode: string;
}

export type FieldErrors = Partial<Record<keyof CheckoutFormValues, string>>;

/**
 * Validate + normalise checkout values. Returns canonicalised values
 * (bare 10-digit mobile, canonical state, trimmed fields) plus per-field
 * errors. Server-side this is the authority; the client mirrors it.
 */
export function validateCheckout(values: CheckoutFormValues): { values: CheckoutFormValues; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const clean = (v: string, max: number) => v.trim().replace(/\s+/g, ' ').slice(0, max);

  const name = clean(values.name, 80);
  if (name.length < 2) errors.name = 'Please enter your full name.';

  const email = values.email.trim().toLowerCase().slice(0, 254);
  if (!isValidEmail(email)) errors.email = 'Please enter a valid email address.';

  const phone = normalizeIndianMobile(values.phone);
  if (!phone) errors.phone = 'Enter a valid 10-digit Indian mobile number.';

  const houseFlat = clean(values.houseFlat, 60);
  if (!houseFlat) errors.houseFlat = 'Please enter your house/flat number.';

  const streetArea = clean(values.streetArea, 120);
  if (streetArea.length < 3) errors.streetArea = 'Please enter your street / area.';

  const landmark = clean(values.landmark ?? '', 80);

  const city = clean(values.city, 60);
  if (city.length < 2) errors.city = 'Please enter your city.';

  const state = canonicalIndianState(values.state);
  if (!state) errors.state = 'Please select a valid Indian state.';

  const pincode = normalizePincode(values.pincode);
  if (!pincode) errors.pincode = 'Enter a valid 6-digit PIN code.';

  const countryRaw = clean(values.country || 'India', 40);
  const country = /^(india|in)$/i.test(countryRaw) ? 'India' : countryRaw;
  if (country !== 'India') errors.country = 'We currently deliver within India only.';

  if (values.paymentMethod !== 'RAZORPAY' && values.paymentMethod !== 'COD') {
    errors.paymentMethod = 'Please choose a payment method.';
  }

  return {
    values: {
      name,
      email,
      phone: phone ?? values.phone.trim(),
      houseFlat,
      streetArea,
      landmark,
      city,
      state: state ?? clean(values.state, 60),
      pincode: pincode ?? values.pincode.trim(),
      country,
      paymentMethod: values.paymentMethod,
      couponCode: values.couponCode.trim().toUpperCase().slice(0, 32),
    },
    errors,
  };
}

/** First error message (for a single-banner UI), or null when valid. */
export function firstCheckoutError(errors: FieldErrors): string | null {
  const order: (keyof CheckoutFormValues)[] = [
    'name', 'email', 'phone', 'houseFlat', 'streetArea', 'landmark',
    'city', 'state', 'pincode', 'country', 'paymentMethod', 'couponCode',
  ];
  for (const key of order) if (errors[key]) return errors[key] ?? null;
  return null;
}
