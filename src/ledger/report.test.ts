import { describe, expect, it } from 'vitest';
import { SAMPLE_PRICES, SAMPLE_TXS } from '../chain/mock';
import type { RawTx } from '../types';
import { csvField, toCsv } from './csv';
import { buildReport } from './report';

const tx = (p: Partial<RawTx>): RawTx => ({
  txid: 'aa', kind: 'received', amountZat: 100_000_000, feeZat: null, height: 1,
  timestamp: Date.parse('2026-12-01T10:00:00Z') / 1000, memo: null, pool: 'orchard',
  status: 'confirmed', ...p,
});

describe('buildReport', () => {
  it('classifies income, expense and internal transfers', () => {
    const r = buildReport([
      tx({ txid: 'in', kind: 'received', amountZat: 2e8, height: 1 }),
      tx({ txid: 'out', kind: 'sent', amountZat: 5e7, feeZat: 10_000, height: 2 }),
      tx({ txid: 'self', kind: 'internal', amountZat: 3e7, feeZat: 10_000, height: 3 }),
    ], {});
    expect(r.rows.map((x) => x.category)).toEqual(['income', 'expense', 'transfer']);
    expect(r.rows.map((x) => x.amountZec)).toEqual([2, -0.5, 0]);
    expect(r.totals).toMatchObject({ incomeZec: 2, expenseZec: 0.5, feesZec: 0.0002, transfersCount: 1 });
    // change is never counted as spending: only 0.5 + fees left the wallet
    expect(r.rows.at(-1)!.balanceZec).toBe(1.4998);
    expect(r.totals.netZec).toBe(1.4998);
  });

  it('prices each tx at its own UTC day', () => {
    const r = buildReport([tx({ amountZat: 15e7 })], { '2026-12-01': 300 });
    expect(r.rows[0]).toMatchObject({ date: '2026-12-01', priceUsd: 300, amountUsd: 450 });
    expect(r.totals.incomeUsd).toBe(450);
  });

  it('counts rows without a price and leaves USD empty', () => {
    const r = buildReport([tx({})], {});
    expect(r.rows[0].amountUsd).toBeNull();
    expect(r.totals.missingPrices).toBe(1);
  });

  it('drops expired txs and puts pending last', () => {
    const r = buildReport([
      tx({ txid: 'p', height: null, timestamp: null, status: 'pending' }),
      tx({ txid: 'x', status: 'expired' }),
      tx({ txid: 'c', height: 5 }),
    ], {});
    expect(r.rows.map((x) => x.txid)).toEqual(['c', 'p']);
    expect(r.rows[1].date).toBe('');
  });

  it('applies user category overrides without changing the balance', () => {
    const r = buildReport([tx({ txid: 'refund', kind: 'received', amountZat: 1e8 })], {}, { refund: 'transfer' });
    expect(r.rows[0]).toMatchObject({ category: 'transfer', amountZec: 0, balanceZec: 1 });
    expect(r.totals.incomeZec).toBe(0);
  });

  it('groups by month', () => {
    const r = buildReport(SAMPLE_TXS, SAMPLE_PRICES);
    expect(r.byMonth.map((m) => m.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(r.byMonth[0].incomeZec).toBe(3.7);
  });

  it('sample data totals (documented in README)', () => {
    const t = buildReport(SAMPLE_TXS, SAMPLE_PRICES).totals;
    expect(t).toMatchObject({ incomeZec: 7.55, expenseZec: 2.35, feesZec: 0.0007, netZec: 5.1993 });
  });
});

describe('csv', () => {
  it('quotes and neutralises formulas in memos', () => {
    expect(csvField('a,b')).toBe('"a,b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvField('-0.5')).toBe('-0.5');
  });

  it('has one line per row plus header', () => {
    const r = buildReport(SAMPLE_TXS, SAMPLE_PRICES);
    const lines = toCsv(r, 'main').trim().split('\r\n');
    expect(lines).toHaveLength(r.rows.length + 1);
    expect(lines[0]).toContain('Memo / purpose');
  });
});
