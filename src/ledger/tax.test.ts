import { describe, expect, it } from 'vitest';
import type { RawTx } from '../types';
import { ImportScanner, TransactionError } from '../chain/import';
import { SAMPLE_TXS } from '../chain/mock';
import { buildReport } from './report';
import { FIAT, REFERENCE_FX } from './prices';
import { buildTaxReport, toTaxCsv } from './tax';

const payment = (id: number, date: string, patch: Partial<RawTx> = {}): RawTx => ({
  ...SAMPLE_TXS[0], txid: id.toString(16).padStart(64, '0'), amountZat: 1e8,
  height: id, timestamp: Date.parse(date) / 1000, complete: true, ...patch,
});
const prices = {
  [FIAT]: { KZT: { '2025-12-31': 100.55, '2026-01-01': 200.05, '2026-02-01': 100.1 } },
  [REFERENCE_FX]: new Set(['2026-02-01']),
};
const history = [
  payment(1, '2026-01-01T04:59:59+05:00'),
  payment(2, '2026-01-01', { amountZat: 2e8 }),
  payment(3, '2026-02-01', { kind: 'sent', feeZat: 1e6 }),
  payment(4, '2026-02-01', { kind: 'internal', feeZat: 2e6 }),
];

describe('KZT statement', () => {
  it('splits on UTC year boundaries and reconciles individual fees and months', () => {
    const { rows } = buildReport(history, prices, {}, 'KZT');
    const months = buildTaxReport(rows, 'month').periods;
    expect(months.map(r => r.period)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(months.map(r => r.net)).toEqual([100.55, 400.1, -103.1]);
    const years = buildTaxReport(rows, 'year').periods;
    expect(years[1]).toMatchObject({
      period: '2026', firstDate: '2026-01-01', lastDate: '2026-02-01', count: 3,
      income: 400.1, expenses: 100.1, fees: 3, net: 297, referenceRates: 2,
    });
  });

  it('respects the visible range and category changes without changing fee ownership', () => {
    const { rows } = buildReport(history, prices, { [history[2].txid]: 'transfer' }, 'KZT');
    const feb = buildTaxReport(rows.slice(2), 'year').periods[0];
    expect(feb).toMatchObject({ expenses: 0, fees: 3, net: -3, count: 2 });
  });

  it('excludes pending, expired and undated records, including dated pending rows', () => {
    const { rows } = buildReport([
      { ...history[0], status: 'pending' }, { ...history[1], status: 'expired' },
      { ...history[2], timestamp: null },
    ], prices, {}, 'KZT');
    expect(buildTaxReport(rows, 'month')).toEqual({ grouping: 'month', periods: [], pending: 1, undated: 1 });
  });

  it('does not label a missing sender fee on an incoming payment as a gap', () => {
    const { rows } = buildReport([history[0]], prices, { [history[0].txid]: 'expense' }, 'KZT');
    expect(buildTaxReport(rows, 'year').periods[0]).toMatchObject({ net: -100.55, unknownFees: 0 });
  });

  it('flags missing prices, incomplete scans and unknown fees separately', () => {
    const { rows } = buildReport([
      payment(1, '2026-01-01', { complete: false }),
      payment(2, '2026-02-01', { kind: 'sent', feeZat: null }),
      payment(3, '2026-03-01'),
    ], prices, {}, 'KZT');
    const periods = buildTaxReport(rows, 'month').periods;
    expect(periods[0]).toMatchObject({ incomplete: 1, net: null });
    expect(periods[1]).toMatchObject({ unknownFees: 1, fees: null, net: null });
    expect(periods[2]).toMatchObject({ missingRates: 1, income: null, net: null });
    expect(buildTaxReport(rows, 'year').periods[0].net).toBeNull();
  });

  it('does not require a quote for a zero-fee transfer', () => {
    const { rows } = buildReport([{ ...history[3], feeZat: 0 }], {});
    expect(buildTaxReport(rows, 'year').periods[0]).toMatchObject({ net: 0, missingRates: 0 });
  });

  it.each(['ru','en','kk'] as const)('exports numeric fields and no wallet identifiers in %s', (lang) => {
    const { rows } = buildReport(history, prices, {}, 'KZT');
    const csv = toTaxCsv(buildTaxReport(rows, 'year'), lang, true);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    const fields = lines[2].split(lang === 'en' ? ',' : ';');
    expect(fields).toHaveLength(15);
    expect(fields[8]).toBe(lang === 'en' ? '297.00' : '297,00');
    expect(fields[13]).toBe('SAMPLE');
    expect(csv).not.toContain(history[0].txid);
    expect(csv).not.toContain(history[0].memo);
  });

  it('imports legacy envelopes and reports invalid fields without echoing values', async () => {
    const scan = (transactions: unknown[]) => new ImportScanner(JSON.stringify({ transactions })).scan();
    expect(await scan(history)).toEqual(history);
    const failure = scan([history[0], { ...history[1], kind: 'private data' }]);
    await expect(failure).rejects.toBeInstanceOf(TransactionError);
    await expect(failure).rejects.toMatchObject({ row: 2, field: 'kind' });
    await expect(failure).rejects.not.toThrow('private data');
  });
});
