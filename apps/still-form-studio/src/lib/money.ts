/** Money helpers. All amounts are integer paise internally; format at the edge. */

export function formatINR(paise: number): string {
  if (!Number.isInteger(paise)) throw new Error(`formatINR expects integer paise, got ${paise}`);
  const rupees = paise / 100;
  const formatted = rupees.toLocaleString('en-IN', {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `₹${formatted}`;
}

/** "499", "499.00", "₹1,299.50" -> paise. Throws on anything unparsable/negative. */
export function parseINRToPaise(input: string): number {
  const cleaned = input.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error(`Invalid INR amount: ${JSON.stringify(input)}`);
  }
  const [rupees, paisePart = ''] = cleaned.split('.');
  return Number(rupees) * 100 + Number(paisePart.padEnd(2, '0') || '0');
}

export function assertPaise(value: number, field: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${field} must be a non-negative integer (paise), got ${value}`);
  }
}
