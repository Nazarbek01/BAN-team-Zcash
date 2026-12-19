import type { Currency, PriceTable } from '../types';

const CACHE_KEY = 'zl.prices.v2';

/** USD first (default), then the rest in picker order. */
export const CURRENCIES: readonly Currency[] = ['USD', 'EUR', 'GBP', 'RUB', 'KZT', 'UAH', 'TRY', 'INR', 'BRL', 'CNY', 'JPY'];

export function isCurrency(value: unknown): value is Currency {
  return CURRENCIES.some((c) => c === value);
}

// Keep prices[date] numeric for the shared USD contract and existing sample data.
// A symbol keeps the other currencies out of the list of UTC dates.
export const FIAT = Symbol('ZEC in other fiat currencies');
/** USD -> X daily rates (fx-daily.json), kept so sample data can use real rates too. */
export const USD_FX = Symbol('USD to other fiat currencies');
export const REFERENCE_FX = Symbol('Frankfurter reference dates');
export const PROVISIONAL = Symbol('Open UTC candle dates');
export type DailyPrices = PriceTable & {
  [FIAT]?: Partial<Record<Currency, PriceTable>>;
  [USD_FX]?: Partial<Record<Currency, PriceTable>>;
  [REFERENCE_FX]?: Set<string>;
  [PROVISIONAL]?: Set<string>;
};

export function validPrice(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && Number.isSafeInteger(Math.round(value * 1_000_000));
}

function decodeSnapshot(data: unknown): DailyPrices {
  if (!data || typeof data !== 'object' || !('days' in data) ||
      !data.days || typeof data.days !== 'object') return {};
  const usd: PriceTable = {};
  const kzt: PriceTable = {};
  const referenceDates = new Set<string>();
  const provisionalDates = new Set<string>();
  for (const [date, pair] of Object.entries(data.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !pair) continue;
    if (validPrice(pair.usd)) usd[date] = pair.usd;
    if (validPrice(pair.kzt)) {
      kzt[date] = pair.kzt;
      if (pair.fxSource === 'Frankfurter') referenceDates.add(date);
    }
    if (pair.provisional === true && (validPrice(pair.usd) || validPrice(pair.kzt))) {
      provisionalDates.add(date);
    }
  }
  return Object.assign(usd, { [FIAT]: { USD: { ...usd }, KZT: kzt }, [REFERENCE_FX]: referenceDates, [PROVISIONAL]: provisionalDates });
}

/** fx-daily.json: {days: {date: {EUR: 0.93, ...}}}, USD -> X rates. */
function decodeFx(data: unknown): Partial<Record<Currency, PriceTable>> {
  const out: Partial<Record<Currency, PriceTable>> = {};
  if (!data || typeof data !== 'object' || !('days' in data) ||
      !data.days || typeof data.days !== 'object') return out;
  for (const [date, rates] of Object.entries(data.days as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !rates || typeof rates !== 'object') continue;
    for (const [code, rate] of Object.entries(rates)) {
      if (!isCurrency(code) || code === 'USD' || code === 'KZT' || !validPrice(rate)) continue;
      (out[code] ??= {})[date] = rate;
    }
  }
  return out;
}

/** ZEC/X = ZEC/USD × USD/X of the same UTC day, rounded like the KZT snapshot (4 decimals). */
export function withFx(prices: DailyPrices, fx: Partial<Record<Currency, PriceTable>>): DailyPrices {
  const fiat = { ...(prices[FIAT] ?? {}) };
  for (const [code, rates] of Object.entries(fx) as [Currency, PriceTable][]) {
    const table: PriceTable = {};
    for (const [date, rate] of Object.entries(rates)) {
      const usd = prices[date];
      if (validPrice(usd)) table[date] = Math.round(usd * rate * 10_000) / 10_000;
    }
    fiat[code] = table;
  }
  return Object.assign(prices, { [FIAT]: fiat, [USD_FX]: fx });
}

/** USD -> X daily rates. Combine with withFx(await fetchDailyPrices(), await fetchFxRates()). */
export async function fetchFxRates(): Promise<Partial<Record<Currency, PriceTable>>> {
  try {
    const response = await fetch('/prices/fx-daily.json', {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return {};
    return decodeFx(await response.json());
  } catch {
    return {};
  }
}

/** ZEC/USD and NBK-based ZEC/KZT. Always the same public snapshot, independent of the wallet's dates. */
export async function fetchDailyPrices(_fromTs?: number, _toTs?: number): Promise<DailyPrices> {
  try {
    const response = await fetch('/prices/zec-daily.json', {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return readCache();
    const data: unknown = await response.json();
    const prices = decodeSnapshot(data);
    if (!Object.keys(prices).length && !Object.keys(prices[FIAT]?.KZT ?? {}).length) return readCache();
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch { /* The report also works with storage disabled. */ }
    return prices;
  } catch {
    return readCache();
  }
}

function readCache(): DailyPrices {
  try {
    return decodeSnapshot(JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}'));
  } catch {
    return {};
  }
}
