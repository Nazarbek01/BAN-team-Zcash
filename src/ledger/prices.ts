import type { PriceTable } from '../types';
import { utcDate } from './report';

const CACHE_KEY = 'zl.prices.v1';

/**
 * Daily ZEC/USD closes for the range [fromTs, toTs] (unix seconds).
 * One request for the whole range, so the price API learns only the date range,
 * never individual transaction dates or amounts. Cached in localStorage.
 * Never throws: on failure returns whatever is cached (possibly empty).
 */
export async function fetchDailyPrices(fromTs: number, toTs: number): Promise<PriceTable> {
  const cached = readCache();
  const days = Math.ceil((toTs - fromTs) / 86400) + 2;
  if (coversRange(cached, fromTs, toTs)) return cached;

  try {
    const fresh = await fromCryptoCompare(toTs, days);
    const merged = { ...cached, ...fresh };
    writeCache(merged);
    return merged;
  } catch (e) {
    console.warn('Price API failed, USD column will be partial', e);
    return cached;
  }
}

async function fromCryptoCompare(toTs: number, days: number): Promise<PriceTable> {
  const out: PriceTable = {};
  let to = toTs + 86400;
  let left = days;
  while (left > 0) {
    const limit = Math.min(left, 2000);
    const url = `https://min-api.cryptocompare.com/data/v2/histoday?fsym=ZEC&tsym=USD&limit=${limit}&toTs=${to}`;
    const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) throw new Error(`price api ${res.status}`);
    const body = await res.json();
    const data: { time: number; close: number }[] = body?.Data?.Data ?? [];
    if (!data.length) break;
    for (const d of data) if (d.close > 0) out[utcDate(d.time)] = d.close;
    to = data[0].time - 86400;
    left -= limit;
  }
  return out;
}

function coversRange(t: PriceTable, fromTs: number, toTs: number): boolean {
  const today = utcDate(Date.now() / 1000);
  for (let ts = fromTs; ts <= toTs; ts += 86400) {
    const d = utcDate(ts);
    if (d !== today && t[d] == null) return false;
  }
  return true;
}

function readCache(): PriceTable {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function writeCache(t: PriceTable) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(t));
  } catch { /* storage full or disabled: fine */ }
}
