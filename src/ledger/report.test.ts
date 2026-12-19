import { describe, expect, it } from 'vitest';
import { SAMPLE_PRICES, SAMPLE_TXS } from '../chain/mock';
import type { RawTx } from '../types';
import { csvField, toCsv } from './csv';
import { FIAT } from './prices';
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

  it('keeps a single zat after a large payment and an internal transfer fee', () => {
    const large = 2_000_000_000_000_000;
    const rows = [
      tx({ amountZat: large }),
      tx({ kind: 'sent', amountZat: large - 2 }),
      tx({ kind: 'internal', amountZat: 1, feeZat: 1 }),
    ];
    const r = buildReport(rows, {});
    expect(r.rows.at(-1)).toMatchObject({ balanceZec: 0.00000001, balanceDeltaZec: -0.00000001 });
    expect(r.totals).toMatchObject({ netZec: 0.00000001, feesZec: 0.00000001, transfersCount: 1 });
    expect(r.byMonth[0].feesZec).toBe(0.00000001);
  });

  it('counts internal fees only, preserving unknown fees and empty memos', () => {
    const r = buildReport([
      tx({ kind: 'internal', feeZat: null, memo: '' }),
      tx({ kind: 'internal', feeZat: 10000, memo: null }),
    ], {});
    expect(r.rows.map((row) => row.memo)).toEqual(['', '']);
    expect(r.rows[0]).toMatchObject({ feeZec: 0, feeKnown: false, amountZec: 0 });
    expect(r.totals).toMatchObject({
      incomeZec: 0, expenseZec: 0, feesZec: 0.0001, transfersCount: 2, missingPrices: 1,
    });
  });

  it('handles empty and entirely expired histories', () => {
    const empty = buildReport([], {});
    expect(buildReport([tx({ status: 'expired', feeZat: 123 })], {})).toEqual(empty);
    expect(empty.byMonth).toEqual([]);
    expect(empty.totals.netZec).toBe(0);
  });

  it('includes pending payments last in totals but excludes undated rows from months', () => {
    const input = [
      tx({ txid: 'p', kind: 'sent', status: 'pending', timestamp: null, height: null }),
      tx({ txid: 'c', amountZat: 2e8 }),
    ];
    const r = buildReport(input, {});
    expect(input[0].txid).toBe('p');
    expect(r.rows[1]).toMatchObject({ txid: 'p', balanceZec: 1 });
    expect(r.totals.netZec).toBe(1);
    expect(r.byMonth[0].expenseZec).toBe(0);
  });

  it('rounds positive and negative halves symmetrically and sums displayed values', () => {
    const r = buildReport([tx({}), tx({ kind: 'sent' })], {
      '2026-12-01': 1.005, [FIAT]: { KZT: { '2026-12-01': 502.505 } },
    }, {}, 'KZT');
    expect(r.rows.map((row) => row.amountUsd)).toEqual([1.01, -1.01]);
    expect(r.rows.map((row) => row.amountFiat)).toEqual([502.51, -502.51]);
    expect(r.totals).toMatchObject({ incomeFiat: 502.51, expenseFiat: 502.51, missingFiatPrices: 0 });
  });

  it('uses UTC boundaries, independent missing prices and separate KZT fees', () => {
    const timestamp = Date.parse('2026-12-01T02:30:00+05:00') / 1000;
    const r = buildReport([tx({ timestamp, kind: 'sent', feeZat: 1e4 }), tx({})], {
      '2026-12-01': 5, [FIAT]: { KZT: { '2026-11-30': 100000 } },
    }, {}, 'KZT');
    expect(r.rows[0]).toMatchObject({ date: '2026-11-30', amountUsd: null, amountFiat: -100000, feeFiat: 10 });
    expect(r.rows[1]).toMatchObject({ amountUsd: 5, amountFiat: null });
    expect(r.totals).toMatchObject({ missingFiatPrices: 1, missingPrices: 1, feesFiat: 10 });
    expect(r.byMonth[0]).toMatchObject({ month: '2026-11', expenseFiat: 100000, feesFiat: 10 });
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
    expect(lines[0]).toBe('date,type,amount_zec,fee_zec,price_usd,amount_usd,memo,txid,height,pool,status,complete,price_provisional');
    expect(toCsv(buildReport(SAMPLE_TXS, SAMPLE_PRICES, {}, 'EUR')).split('\r\n')[0]).toContain('amount_usd,price_eur,amount_eur,memo');
    expect(lines[1]).toContain(',"Invoice #101 - logo design, Kazakh Coffee LLP",');
    expect(lines.at(-1)).toContain(',pending,');
  });

  it('writes UTF-8 BOM once, signed amounts, optional completeness, and escaped Unicode text', () => {
    const r = buildReport([{
      ...tx({ kind: 'sent', amountZat: 5e7, feeZat: 1, memo: 'Төлем, "A"\r\nB' }), complete: false,
    }], { '2026-12-01': 2, [FIAT]: { KZT: { '2026-12-01': 987.6543 } } }, {}, 'KZT');
    const csv = toCsv(r);
    expect([...new TextEncoder().encode(csv).slice(0, 4)]).toEqual([239, 187, 191, 100]);
    expect(csv).toContain('\r\n2026-12-01,expense,-0.50000000,0.00000001,2.00,-1.00,987.6543,-493.83,"Төлем, ""A""\r\nB",aa,1,orchard,confirmed,false,\r\n');
  });

  it('leaves unknown fees, prices and completeness blank and preserves known zero', () => {
    const csv = toCsv(buildReport([tx({}), { ...tx({ feeZat: 0 }), complete: true }], {}, {}, 'KZT'));
    expect(csv).toContain('income,1.00000000,,,,,,,aa,1,orchard,confirmed,,\r\n');
    expect(csv).toContain('income,1.00000000,0.00000000,,,,,,aa,1,orchard,confirmed,true,\r\n');
  });

  it.each(['=1+2', '+5', '-5', '@SUM(A1)', '  =1', '\t@cmd'])('treats memo %j as text', (memo) => {
    const csv = toCsv(buildReport([tx({ memo })], {}));
    expect(csv).toContain(`,'${memo},aa,`);
  });
});
