import type { PriceTable } from '../types';
import { utcDate } from './report';

const CACHE_KEY = 'zl.prices.v1';

/**
 * Daily ZEC/USD closes for the range [fromTs, toTs] (unix seconds).
 * Whole-range requests only, so the price API learns only the date range,
 * never individual transaction dates or amounts. Cached in localStorage.
 * Never throws: on failure returns whatever is cached (possibly empty).
 */
export async function fetchDailyPrices(fromTs: number, toTs: number): Promise<PriceTable> {
  const cached = readCache();
  if (coversRange(cached, fromTs, toTs)) return cached;

  // CoinGecko first (no key, CORS, but public API only serves the last 365 days),
  // then Binance daily candles (full history, unavailable in some countries).
  const sources: [string, () => Promise<PriceTable>][] = [
    ['coingecko', () => fromCoinGecko(fromTs, toTs)],
    ['binance', () => fromBinance(fromTs, toTs)],
  ];
  let merged = { ...cached };
  for (const [name, load] of sources) {
    try {
      merged = { ...(await load()), ...merged };
      if (coversRange(merged, fromTs, toTs)) break;
    } catch (e) {
      console.warn(`Price source ${name} failed`, e);
    }
  }
  writeCache(merged);
  return merged;
}

const YEAR = 365 * 86400;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
  return res.json();
}

/** Daily value = last quote of each UTC day. */
async function fromCoinGecko(fromTs: number, toTs: number): Promise<PriceTable> {
  const now = Math.floor(Date.now() / 1000);
  const from = Math.max(fromTs - 86400, now - YEAR + 3600);
  const to = Math.min(toTs + 86400, now);
  if (from >= to) return {};
  const body = (await getJson(
    `https://api.coingecko.com/api/v3/coins/zcash/market_chart/range?vs_currency=usd&from=${from}&to=${to}`,
  )) as { prices?: [number, number][] };
  const out: PriceTable = {};
  for (const [ms, price] of body.prices ?? []) if (price > 0) out[utcDate(ms / 1000)] = price;
  return out;
}

/** Binance ZEC/USDT daily candles, close price. Max 1000 days per request. */
async function fromBinance(fromTs: number, toTs: number): Promise<PriceTable> {
  const out: PriceTable = {};
  let start = (fromTs - 86400) * 1000;
  const end = (toTs + 86400) * 1000;
  while (start < end) {
    const rows = (await getJson(
      `https://api.binance.com/api/v3/klines?symbol=ZECUSDT&interval=1d&startTime=${start}&endTime=${end}&limit=1000`,
    )) as [number, string, string, string, string][];
    if (!rows.length) break;
    for (const r of rows) out[utcDate(r[0] / 1000)] = Number(r[4]);
    start = rows[rows.length - 1][0] + 86400_000;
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
