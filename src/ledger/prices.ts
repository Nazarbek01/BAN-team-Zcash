import type { PriceTable } from '../types';

const CACHE_KEY = 'zl.prices.v2';

// Keep prices[date] numeric for the shared USD contract and existing sample data.
// A symbol keeps the optional second currency out of the list of UTC dates.
export const KZT = Symbol('ZEC/KZT');
export const REFERENCE_FX = Symbol('Frankfurter reference dates');
export const PROVISIONAL = Symbol('Open UTC candle dates');
export type DailyPrices = PriceTable & {
  [KZT]?: PriceTable;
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
  return Object.assign(usd, { [KZT]: kzt, [REFERENCE_FX]: referenceDates, [PROVISIONAL]: provisionalDates });
}

/** Always fetch the same public snapshot, independent of the wallet's dates. */
export async function fetchDailyPrices(_fromTs?: number, _toTs?: number): Promise<DailyPrices> {
  try {
    const response = await fetch('/prices/zec-daily.json', {
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return readCache();
    const data: unknown = await response.json();
    const prices = decodeSnapshot(data);
    if (!Object.keys(prices).length && !Object.keys(prices[KZT] ?? {}).length) return readCache();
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
