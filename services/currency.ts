/**
 * services/currency.ts
 * Fetches live exchange rates and caches them for 1 hour.
 * Uses the free frankfurter.app API (no API key required).
 */

export type CurrencyCode = 'TRY' | 'USD' | 'EUR';

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  label: string;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: 'TRY', symbol: '₺', label: 'Türk Lirası (₺)' },
  { code: 'USD', symbol: '$', label: 'ABD Doları ($)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
];

/* ------------------------------------------------------------------ */
/*  Cache                                                              */
/* ------------------------------------------------------------------ */
interface RateCache {
  rates: Record<string, number>; // e.g. { USD: 0.027, EUR: 0.025 }
  base: string;
  fetchedAt: number; // ms timestamp
}

const CACHE_DURATION_MS = 60 * 60 * 1000; // 1 hour
let cache: RateCache | null = null;

/* ------------------------------------------------------------------ */
/*  Fetch rates                                                        */
/* ------------------------------------------------------------------ */
/**
 * Returns an object like { USD: 38.5, EUR: 42.1, TRY: 1 }
 * representing how many TRY is 1 unit of each currency.
 */
export async function getRatesToTRY(): Promise<Record<CurrencyCode, number>> {
  const fallback: Record<CurrencyCode, number> = { TRY: 1, USD: 38, EUR: 42 };

  // Return cached if still fresh
  if (cache && Date.now() - cache.fetchedAt < CACHE_DURATION_MS) {
    return buildTRYRates(cache);
  }

  try {
    // Fetch USD→TRY and EUR→TRY in one call
    const response = await fetch(
      'https://api.frankfurter.app/latest?from=USD&to=TRY,EUR'
    );

    if (!response.ok) throw new Error('API response not ok');

    const data = await response.json();
    // data.rates = { TRY: 38.xx, EUR: 0.9x }  (how many TRY/EUR per 1 USD)

    cache = {
      rates: data.rates,
      base: data.base, // "USD"
      fetchedAt: Date.now(),
    };

    return buildTRYRates(cache);
  } catch (err) {
    console.warn('Could not fetch exchange rates, using fallback:', err);
    return fallback;
  }
}

function buildTRYRates(c: RateCache): Record<CurrencyCode, number> {
  // c.base = "USD", c.rates = { TRY: 38.5, EUR: 0.92 }
  const usdToTry = c.rates['TRY'] ?? 38;
  const usdToEur = c.rates['EUR'] ?? 0.92;
  // 1 EUR = (1 / usdToEur) USD = (1 / usdToEur) * usdToTry TRY
  const eurToTry = usdToTry / usdToEur;

  return {
    TRY: 1,
    USD: usdToTry,
    EUR: eurToTry,
  };
}

/**
 * Converts an amount in a given currency to TRY.
 */
export async function convertToTRY(
  amount: number,
  currency: CurrencyCode
): Promise<number> {
  if (currency === 'TRY') return amount;
  const rates = await getRatesToTRY();
  return amount * (rates[currency] ?? 1);
}

/**
 * Returns the currency symbol for a given code.
 */
export function getCurrencySymbol(code: CurrencyCode | string): string {
  const found = CURRENCIES.find((c) => c.code === code);
  return found?.symbol ?? code;
}
