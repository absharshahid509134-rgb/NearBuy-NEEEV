/**
 * Store configuration (Phase 6) — shipping, GST and COD, all env-configurable.
 *
 * Single source of truth for every money-affecting storefront setting.
 * Pure parsers take an env record so they are unit-testable without touching
 * process.env. Invalid values fall back to the documented defaults (never to
 * a silently different charge): money rules fail safe, not inventive.
 *
 * Defaults preserve Phase 1–5 behaviour exactly:
 *   shipping fee ₹79, free shipping at/over ₹999 (after discount),
 *   GST 0% (prices carry no separate tax), COD disabled.
 */

export interface StoreConfig {
  /** Flat shipping fee in paise, charged below the free-shipping threshold. */
  shippingFeePaise: number;
  /** Free shipping when (subtotal - discount) reaches this many paise. 0 = always free. */
  freeShippingThresholdPaise: number;
  /** GST rate in basis points (1800 = 18%). 0 = no GST configured. */
  gstRateBps: number;
  /**
   * true (default): catalogue prices already include GST — the GST amount is
   * extracted and displayed, never added on top.
   * false: GST is added on top of (subtotal - discount) at checkout.
   */
  gstPricesIncludeTax: boolean;
  /** COD master switch. Default off — COD appears only when deliberately enabled. */
  codEnabled: boolean;
  /** Flat COD handling fee in paise (0 = none). */
  codFeePaise: number;
  /** COD refused for orders over this total (paise). null = no cap. */
  codMaxOrderPaise: number | null;
  /** PIN prefixes (e.g. "97") where COD is not offered. */
  codExcludedPinPrefixes: string[];
}

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  shippingFeePaise: 79_00,
  freeShippingThresholdPaise: 999_00,
  gstRateBps: 0,
  gstPricesIncludeTax: true,
  codEnabled: false,
  codFeePaise: 0,
  codMaxOrderPaise: null,
  codExcludedPinPrefixes: [],
};

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (raw == null || raw.trim() === '') return fallback;
  const n = Number(raw.trim());
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw == null || raw.trim() === '') return fallback;
  const v = raw.trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(v)) return true;
  if (['false', '0', 'no', 'off'].includes(v)) return false;
  return fallback;
}

export function storeConfigFromEnv(env: Record<string, string | undefined> = process.env): StoreConfig {
  const prefixes = (env.COD_EXCLUDED_PIN_PREFIXES ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter((p) => /^\d{1,6}$/.test(p));

  const codMaxRaw = env.COD_MAX_ORDER_PAISE?.trim();
  const gstBps = parseNonNegativeInt(env.GST_RATE_BPS, DEFAULT_STORE_CONFIG.gstRateBps);

  return {
    shippingFeePaise: parseNonNegativeInt(env.SHIPPING_FEE_PAISE, DEFAULT_STORE_CONFIG.shippingFeePaise),
    freeShippingThresholdPaise: parseNonNegativeInt(
      env.FREE_SHIPPING_THRESHOLD_PAISE,
      DEFAULT_STORE_CONFIG.freeShippingThresholdPaise,
    ),
    // Cap at 100% (10000 bps) — a mis-typed rate must not produce absurd totals.
    gstRateBps: Math.min(gstBps, 10_000),
    gstPricesIncludeTax: parseBool(env.GST_PRICES_INCLUDE_TAX, DEFAULT_STORE_CONFIG.gstPricesIncludeTax),
    codEnabled: parseBool(env.COD_ENABLED, DEFAULT_STORE_CONFIG.codEnabled),
    codFeePaise: parseNonNegativeInt(env.COD_FEE_PAISE, DEFAULT_STORE_CONFIG.codFeePaise),
    codMaxOrderPaise: codMaxRaw ? parseNonNegativeInt(codMaxRaw, DEFAULT_STORE_CONFIG.codMaxOrderPaise ?? 0) || null : null,
    codExcludedPinPrefixes: prefixes,
  };
}

export function getStoreConfig(): StoreConfig {
  return storeConfigFromEnv();
}

/** Fulfilment support for COD: our POD partner must be configured to fulfil COD orders. */
export function fulfilmentConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.QIKINK_API_KEY && env.QIKINK_API_SECRET);
}

export function razorpayConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
}

/**
 * Is COD offerable at all (before PIN/total checks)?
 * Requires: COD_ENABLED + fulfilment (Qikink) configured. Both gates are
 * deliberate — COD without a fulfilment partner that supports it would
 * strand paid-at-door orders we cannot print/shipping-produce.
 */
export function codMasterEnabled(config: StoreConfig, env: Record<string, string | undefined> = process.env): boolean {
  return config.codEnabled && fulfilmentConfigured(env);
}

/** Full COD availability for a specific delivery PIN + order total. Pure. */
export function codAvailableFor(
  config: StoreConfig,
  args: { pincode: string; totalPaise: number; fulfilmentReady: boolean },
): boolean {
  if (!config.codEnabled || !args.fulfilmentReady) return false;
  if (!/^[1-9]\d{5}$/.test(args.pincode.trim())) return false;
  if (config.codExcludedPinPrefixes.some((prefix) => args.pincode.startsWith(prefix))) return false;
  if (config.codMaxOrderPaise != null && args.totalPaise > config.codMaxOrderPaise) return false;
  return true;
}

/** Human GST label for summaries: "GST (18%, included in prices)" / "GST (18%)" / null when 0%. */
export function gstLabel(config: StoreConfig): string | null {
  if (config.gstRateBps <= 0) return null;
  const pct = Number.isInteger(config.gstRateBps / 100) ? String(config.gstRateBps / 100) : (config.gstRateBps / 100).toFixed(2).replace(/0$/, '');
  return config.gstPricesIncludeTax ? `GST (${pct}%, included in prices)` : `GST (${pct}%)`;
}
