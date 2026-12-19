import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAMPLE_TXS } from '../chain/mock';
import { ImportScanner } from '../chain/import';
import { toCsv } from './csv';
import { FIAT, fetchDailyPrices, PROVISIONAL } from './prices';
import { buildTaxReport, toTaxCsv } from './tax';
import { buildReport } from './report';

const day = '2026-10-03';
const snapshot = { days: { [day]: { usd: 101, kzt: 50500 } } };

afterEach(() => vi.unstubAllGlobals());

describe('daily prices', () => {
  it('keeps an open candle provisional across storage, journal and tax CSV, then replaces it with the close', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ days: { [day]: { usd: 101, kzt: 50500, provisional: true } } }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json(snapshot)));
    for (let i = 0; i < 2; i++) {
      const prices = await fetchDailyPrices();
      expect(prices[PROVISIONAL]?.has(day)).toBe(true);
      const report = buildReport([{ ...SAMPLE_TXS[0], complete: true }], prices, {}, 'KZT');
      expect(report.rows[0]).toMatchObject({ amountFiat: 126250, provisionalPrice: true });
      expect(toCsv(report)).toMatch(/,confirmed,true,true\r\n/);
      const tax = buildTaxReport(report.rows, 'month');
      expect(tax.periods[0]).toMatchObject({ net: 126250, provisionalRates: 1 });
      expect(toTaxCsv(tax, 'ru')).toContain(';1\r\n');
    }
    const prices = await fetchDailyPrices();
    expect(prices[PROVISIONAL]?.has(day)).toBe(false);
  });
  it('requests one fixed same-origin URL regardless of wallet dates', async () => {
    const request = vi.fn(async (_url: string) => Response.json(snapshot));
    vi.stubGlobal('fetch', request);
    const a = await fetchDailyPrices(0, 10);
    const b = await fetchDailyPrices(1720000000, 1730000000);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenCalledWith('/prices/zec-daily.json', expect.objectContaining({
      credentials: 'omit', referrerPolicy: 'no-referrer',
    }));
    expect(request.mock.calls[0][0]).toBe(request.mock.calls[1][0]);
    expect(a[day]).toBe(101);
    expect(b[FIAT]?.KZT?.[day]).toBe(50500);
    expect(Object.keys(a)).toEqual([day]);
  });

  it('preserves both currencies offline and ignores malformed replacements', async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json(snapshot))
      .mockResolvedValueOnce(Response.json({ days: { [day]: { usd: -1, kzt: 'bad' } } }))
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockRejectedValueOnce(new Error('offline')));
    for (let i = 0; i < 4; i++) {
      const prices = await fetchDailyPrices(0, 100);
      expect(prices[day]).toBe(101);
      expect(prices[FIAT]?.KZT?.[day]).toBe(50500);
    }
    expect(storage.size).toBe(1);
  });

  it('still reports ZEC when both storage and network are unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    vi.stubGlobal('localStorage', undefined);
    const prices = await fetchDailyPrices(0, 1);
    const report = buildReport(SAMPLE_TXS, prices);
    expect(report.totals.netZec).toBe(5.1993);
    expect(report.rows[0]).toMatchObject({ amountUsd: null, amountFiat: null });
  });

  it('keeps valid KZT prices when the corresponding USD quote is unusable', async () => {
    const days = { [day]: { usd: 1e305, kzt: 50500 } };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ days })));
    const prices = await fetchDailyPrices(0, 1);
    const row = buildReport(SAMPLE_TXS, prices, {}, 'KZT').rows[0];
    expect(row).toMatchObject({ amountUsd: null, amountFiat: 126250 });
  });

  it('connects file import, daily prices, totals and CSV without wallet access', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(snapshot)));
    const rows = await new ImportScanner(JSON.stringify([SAMPLE_TXS[0]])).scan();
    const report = buildReport(rows, await fetchDailyPrices(0, 1), {}, 'KZT');
    expect(report.totals).toMatchObject({ incomeUsd: 252.5, incomeFiat: 126250 });
    expect(toCsv(report)).toContain('2026-10-03,income,2.50000000,,101.00,252.50,50500.0000,126250.00,');
  });
});
