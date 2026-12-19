import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';
// @ts-expect-error plain ESM helper shared with the Node updater
import { buildFxDays } from './fx-snapshot.mjs';
import { FIAT, withFx } from './prices';
import { buildReport } from './report';
import { buildTaxReport, toTaxCsv } from './tax';
import type { RawTx } from '../types';

const day = '2026-12-18'; // Friday
const ts = Date.parse(`${day}T12:00:00Z`) / 1000;
const tx = (over: Partial<RawTx>): RawTx => ({
  txid: 'aa', kind: 'received', amountZat: 2e8, feeZat: null, height: 1, timestamp: ts,
  memo: null, pool: 'orchard', status: 'confirmed', complete: true, ...over,
});

describe('fx snapshot', () => {
  it('fills weekends with the last published rate, never a later one', () => {
    const rows = [
      { date: '2026-12-18', quote: 'EUR', rate: 0.9 },
      { date: '2026-12-21', quote: 'EUR', rate: 0.95 },
      { date: '2026-12-18', quote: 'XXX', rate: 5 },
    ];
    const days = buildFxDays(rows, '2026-12-17', '2026-12-21', ['EUR']);
    expect(days['2026-12-17']).toBeUndefined();
    expect(days['2026-12-19']).toEqual({ EUR: 0.9 });
    expect(days['2026-12-20']).toEqual({ EUR: 0.9 });
    expect(days['2026-12-21']).toEqual({ EUR: 0.95 });
  });

  it('rejects broken rates instead of writing them', () => {
    expect(() => buildFxDays([{ date: day, quote: 'EUR', rate: -1 }], day, day, ['EUR'])).toThrow();
  });
});

describe('report in another currency', () => {
  const prices = withFx({ [day]: 100 }, { EUR: { [day]: 0.9 }, GBP: {} });

  it('converts with the same-day USD close and keeps USD columns', () => {
    expect(prices[FIAT]?.EUR?.[day]).toBe(90);
    const r = buildReport([tx({}), tx({ txid: 'bb', kind: 'sent', amountZat: 5e7, feeZat: 1e6 })], prices, {}, 'EUR');
    expect(r.currency).toBe('EUR');
    expect(r.rows[0]).toMatchObject({ amountUsd: 200, priceFiat: 90, amountFiat: 180 });
    expect(r.totals).toMatchObject({ incomeFiat: 180, expenseFiat: 45, feesFiat: 0.9, missingFiatPrices: 0 });
    const csv = toCsv(r).split('\r\n');
    expect(csv[0]).toContain('price_usd,amount_usd,price_eur,amount_eur,memo');
    expect(csv[1]).toContain(',100.00,200.00,90.0000,180.00,');
  });

  it('marks a currency without a rate as missing instead of zero', () => {
    const r = buildReport([tx({})], prices, {}, 'GBP');
    expect(r.rows[0]).toMatchObject({ amountUsd: 200, amountFiat: null });
    expect(r.totals.missingFiatPrices).toBe(1);
  });

  it('USD needs no extra columns and the tax summary uses the chosen code', () => {
    const usd = buildReport([tx({})], prices);
    expect(usd.rows[0]).toMatchObject({ amountUsd: 200, amountFiat: 200 });
    expect(toCsv(usd).split('\r\n')[0]).not.toContain('price_usd,amount_usd,price_');
    const eur = buildReport([tx({})], prices, {}, 'EUR');
    expect(toTaxCsv(buildTaxReport(eur.rows, 'year'), 'en', false, 'EUR').split('\r\n')[0]).toContain('Income EUR');
  });
});
