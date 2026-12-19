import { describe, expect, it } from 'vitest';
import { buildReport } from '../ledger/report';
import { FIAT } from '../ledger/prices';
import type { RawTx } from '../types';
import { buildBook, cleanMemo, dayText, fiatUnknown, minorText, parseFigure, truncateMemo, zecParts, zecText } from './book';

const day = (iso: string) => Date.parse(`${iso}T12:00:00Z`) / 1000;
const tx = (p: Partial<RawTx>): RawTx => ({
  txid: 'a'.repeat(64), kind: 'received', amountZat: 0, feeZat: null, height: 1, timestamp: day('2026-10-01'),
  memo: null, pool: 'orchard', status: 'confirmed', complete: true, ...p,
});
const prices = Object.assign({ '2026-10-01': 300, '2026-10-02': 310 }, { [FIAT]: { USD: { '2026-10-01': 300, '2026-10-02': 310 }, KZT: { '2026-10-01': 150_000, '2026-10-02': 155_000 } } });

const TXS: RawTx[] = [
  tx({ txid: '1'.repeat(64), amountZat: 250_000_000, height: 1 }),
  tx({ txid: '2'.repeat(64), kind: 'sent', amountZat: 80_000_000, feeZat: 15_000, height: 2, timestamp: day('2026-10-02') }),
  tx({ txid: '3'.repeat(64), kind: 'internal', amountZat: 50_000_000, feeZat: 10_000, height: 3, timestamp: day('2026-10-02') }),
  tx({ txid: '4'.repeat(64), kind: 'sent', amountZat: 20_000_000, feeZat: 10_000, height: null, timestamp: null, status: 'pending' }),
];

describe('buildBook', () => {
  const book = buildBook(buildReport(TXS, prices, {}, 'KZT').rows, TXS);

  it('counts income, expense and every fee, keeps internal and pending outside the totals', () => {
    expect(book.totals.in.z).toBe(250_000_000n);
    expect(book.totals.out.z).toBe(-80_000_000n);
    expect(book.totals.fee.z).toBe(-25_000n); // expense fee + internal transfer fee, not the pending one
    expect(book.net.z).toBe(250_000_000n - 80_000_000n - 25_000n);
    expect(book.counts).toEqual({ inTotals: 2, internal: 1, pending: 1, partial: 0, feeUnknown: 0, expired: 0 });
    expect(book.pending).toHaveLength(1);
  });

  it('shows the moved amount of an internal transfer, unsigned and without fiat', () => {
    const int = book.lines.find((l) => l.grp === null)!;
    expect(int.v).toEqual({ z: 50_000_000n, k: null, u: null });
    expect(int.fee?.z).toBe(-10_000n);
  });

  it('every total equals the sum of its visible postings, in each currency', () => {
    for (const c of ['z', 'k', 'u'] as const) {
      let all = 0n;
      for (const g of ['in', 'out', 'fee'] as const) {
        const posts = book.lines.flatMap((l) => [
          l.grp === g && l.v.z !== 0n ? l.v[c] : null,
          g === 'fee' && l.fee ? l.fee[c] : null,
        ]);
        const sum = posts.reduce<bigint>((a, v) => a + (v ?? 0n), 0n);
        expect(sum).toBe(book.totals[g][c]);
        all += sum;
      }
      expect(all).toBe(book.net[c]);
    }
    expect(book.totals.in.u).toBe(75_000n); // 2.5 ZEC × $300
    expect(book.totals.out.k).toBe(-12_400_000n); // 0.8 ZEC × 155 000 ₸
  });

  it('a missing rate adds nothing and is counted', () => {
    const noRate = [tx({ amountZat: 100_000_000, timestamp: day('2026-11-01') })];
    const b = buildBook(buildReport(noRate, prices, {}, 'KZT').rows, noRate);
    expect(b.totals.in).toEqual({ z: 100_000_000n, k: 0n, u: 0n });
    expect(b.missingK).toBe(1);
    expect(b.missingU).toBe(1);
  });

  it('marks incomplete rows and unknown fees of our own payments', () => {
    const rows = [tx({ complete: false, amountZat: 1 }), tx({ txid: 'b'.repeat(64), kind: 'sent', amountZat: 5, feeZat: null, height: 2 })];
    const b = buildBook(buildReport(rows, prices, {}, 'KZT').rows, rows);
    expect(b.counts.partial).toBe(1);
    expect(b.counts.feeUnknown).toBe(1);
    expect(b.lines.find((l) => l.feeUnknown)?.fee).toBeNull();
  });

  it('all rates missing: every fiat total is unknown, not a real zero (M-04, M-29)', () => {
    const b = buildBook(buildReport(TXS, {}, {}, 'KZT').rows, TXS);
    expect(b.missingK).toBe(4); // income, expense, expense fee, internal fee (postings)
    expect(b.missingU).toBe(4);
    expect(b.missingRowsK).toBe(3); // distinct transactions, not postings
    expect(b.missingRowsU).toBe(3);
    for (const g of ['in', 'out', 'fee', 'net'] as const) {
      expect(fiatUnknown(b.cover[g].k)).toBe(true);
      expect(fiatUnknown(b.cover[g].u)).toBe(true);
    }
    expect(b.totals.in.z).toBe(250_000_000n); // ZEC is still exact
  });

  it('partial rates: the total covers the known postings and says how many are missing', () => {
    const mixed = [...TXS, tx({ txid: '5'.repeat(64), amountZat: 100_000_000, height: 5, timestamp: day('2026-11-01') })];
    const b = buildBook(buildReport(mixed, prices, {}, 'KZT').rows, mixed);
    expect(b.cover.in.k).toEqual({ known: 1, missing: 1, z: 250_000_000n }); // ZEC of the priced posting
    expect(fiatUnknown(b.cover.in.k)).toBe(false);
    expect(b.totals.in.k).toBe(37_500_000n); // only the 2.5 ZEC × 150 000 ₸ row
    expect(b.missingRowsK).toBe(1);
  });

  it('an empty group is not "unknown": nothing to value is not a missing rate', () => {
    const only = [TXS[0]];
    const b = buildBook(buildReport(only, {}, {}, 'KZT').rows, only);
    expect(fiatUnknown(b.cover.out.k)).toBe(false);
    expect(fiatUnknown(b.cover.in.k)).toBe(true);
  });

  it('pending only: no lines, all totals zero, everything listed as pending', () => {
    const pend = [
      tx({ txid: '6'.repeat(64), status: 'pending', amountZat: 10, height: null }),
      tx({ txid: '7'.repeat(64), kind: 'sent', status: 'pending', amountZat: 5, feeZat: 1, height: null, timestamp: null }),
    ];
    const b = buildBook(buildReport(pend, prices, {}, 'KZT').rows, pend);
    expect(b.lines).toEqual([]);
    expect(b.pending).toHaveLength(2);
    expect(b.net).toEqual({ z: 0n, k: 0n, u: 0n });
    expect(b.counts.inTotals).toBe(0);
    expect(b.counts.pending).toBe(2);
  });

  it('expired transactions are in neither lines nor pending, but are counted (M-13)', () => {
    const exp = [...TXS, tx({ txid: '8'.repeat(64), status: 'expired', amountZat: 999, height: null })];
    const b = buildBook(buildReport(exp, prices, {}, 'KZT').rows, exp);
    expect(b.counts.expired).toBe(1);
    expect([...b.lines, ...b.pending].some((l) => l.row.txid === '8'.repeat(64))).toBe(false);
    expect(b.net.z).toBe(book.net.z);
    const all = [tx({ status: 'expired' }), tx({ txid: '9'.repeat(64), status: 'expired' })];
    const e = buildBook(buildReport(all, prices, {}, 'KZT').rows, all);
    expect(e.lines).toEqual([]);
    expect(e.pending).toEqual([]);
    expect(e.counts.expired).toBe(2);
  });

  it('counts incomplete rows inside each total (M-06)', () => {
    const rows = [tx({ complete: false, amountZat: 100 }), tx({ txid: 'c'.repeat(64), kind: 'sent', amountZat: 5, feeZat: 1, height: 2 })];
    const b = buildBook(buildReport(rows, prices, {}, 'KZT').rows, rows);
    expect(b.partialIn).toEqual({ in: 1, out: 0, fee: 0, net: 1 });
  });

  it('an internal transfer with an unknown fee stays outside the totals', () => {
    const rows = [tx({ kind: 'internal', amountZat: 50, feeZat: null })];
    const b = buildBook(buildReport(rows, prices, {}, 'KZT').rows, rows);
    const l = b.lines[0];
    expect(l.grp).toBeNull();
    expect(l.fee).toBeNull();
    expect(b.net).toEqual({ z: 0n, k: 0n, u: 0n });
  });

  it('keeps zatoshi precision at MAX_MONEY', () => {
    const rows = [tx({ amountZat: 2_100_000_000_000_000 })];
    const b = buildBook(buildReport(rows, {}, {}, 'KZT').rows, rows);
    expect(b.totals.in.z).toBe(2_100_000_000_000_000n);
    expect(zecText(-2_099_999_999_999_999n, 'ru')).toBe('−20\u2009999\u2009999,99999999');
  });

  it('reconciles for random books: net = in + out + fee in every currency', () => {
    let seed = 7;
    const rnd = (n: number) => { seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648; return seed % n; };
    const kinds = ['received', 'sent', 'internal'] as const;
    for (let i = 0; i < 200; i++) {
      const txs = Array.from({ length: 1 + rnd(8) }, (_, j) => tx({
        txid: `${i}-${j}`.padEnd(64, 'f'), kind: kinds[rnd(3)], amountZat: rnd(10 ** 9), feeZat: rnd(4) ? rnd(20_000) : null,
        height: j + 1, timestamp: day(rnd(2) ? '2026-10-01' : '2026-10-02'), status: rnd(6) ? 'confirmed' : 'pending',
      }));
      const b = buildBook(buildReport(txs, prices, {}, 'KZT').rows, txs);
      for (const c of ['z', 'k', 'u'] as const) {
        expect(b.net[c]).toBe(b.totals.in[c] + b.totals.out[c] + b.totals.fee[c]);
      }
      const posted = b.lines.reduce((a, l) => a + (l.grp ? l.v.z : 0n) + (l.fee?.z ?? 0n), 0n);
      expect(posted).toBe(b.net.z);
    }
  });

  it('handles an empty book', () => {
    const b = buildBook([], []);
    expect(b.net).toEqual({ z: 0n, k: 0n, u: 0n });
    expect(b.lines).toEqual([]);
  });
});

describe('typesetting', () => {
  it('ZEC has 8 decimals, a real minus and dimmable trailing zeros', () => {
    expect(zecParts(-250_000_000n, 'ru')).toEqual({ head: '−2,5', tail: '0000000' });
    expect(zecParts(48_410_000n, 'ru')).toEqual({ head: '+0,4841', tail: '0000' });
    expect(zecParts(0n, 'ru')).toEqual({ head: '0,0', tail: '0000000' });
    expect(zecText(123_456_789_012n, 'en')).toBe('+1,234.56789012');
    expect(zecText(123_456_789_012n, 'ru', 'none')).toBe('1\u2009234,56789012');
  });

  it('fiat in minor units, grouped per locale', () => {
    expect(minorText(-36_658_230n, 'ru')).toBe('−366\u2009582,30');
    expect(minorText(165_003n, 'en')).toBe('+1,650.03');
    expect(minorText(5n, 'ru', 'neg')).toBe('0,05');
  });

  it('parses its own output back to integers', () => {
    for (const v of [-36_658_230n, 165_003n, 0n, 1n]) expect(parseFigure(minorText(v, 'ru'))).toBe(v);
    for (const v of [-250_000_000n, 123_456_789_012n]) expect(parseFigure(zecText(v, 'en'))).toBe(v);
  });

  it('dates are numeric and short', () => {
    expect(dayText('2026-10-20', 'ru')).toBe('20.10.2026');
    expect(dayText('2026-10-20', 'en')).toBe('2026-10-20');
    expect(dayText('', 'ru')).toBe('');
    expect(dayText('1970-01-01', 'ru')).toBe('01.01.1970');
  });

  it('parseFigure round-trips every language, zero and negatives', () => {
    for (const L of ['ru', 'en'] as const) {
      for (const v of [0n, 1n, -1n, -123_456_789n, 2_100_000_000_000_000n]) expect(parseFigure(zecText(v, L))).toBe(v);
    }
  });
});

describe('memo hygiene (M-39)', () => {
  it('cuts by code points, never inside a surrogate pair', () => {
    const { text, cut } = truncateMemo('😀'.repeat(40), 60);
    expect(cut).toBe(false);
    const long = truncateMemo('😀'.repeat(80), 60);
    expect(long.cut).toBe(true);
    expect([...long.text]).toHaveLength(61); // 60 + «…»
    expect(/[\ud800-\udbff](?![\udc00-\udfff])/.test(long.text)).toBe(false);
    expect(text).toBe('😀'.repeat(40));
  });
  it('shows bidi overrides and controls as visible codes instead of applying them', () => {
    const m = cleanMemo('\u202eabc\u0000 ok\nnext');
    expect(m).not.toMatch(/[\u202e\u0000]/);
    expect(m).toContain('[U+202E]');
    expect(m).toContain('[U+0000]');
    expect(m).toContain('\n'); // line breaks of multi-memos are kept
  });
  it('turns CRLF and lone CR into plain line breaks, not visible codes (QD2-01)', () => {
    const m = cleanMemo('line1\r\nline2\rline3\n');
    expect(m).toBe('line1\nline2\nline3\n');
    expect(m).not.toContain('[U+000D]');
  });
});
