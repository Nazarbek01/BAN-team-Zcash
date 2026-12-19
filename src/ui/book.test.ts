import { describe, expect, it } from 'vitest';
import { buildReport } from '../ledger/report';
import { KZT } from '../ledger/prices';
import type { RawTx } from '../types';
import { buildBook, dayText, minorText, parseFigure, zecParts, zecText } from './book';

const day = (iso: string) => Date.parse(`${iso}T12:00:00Z`) / 1000;
const tx = (p: Partial<RawTx>): RawTx => ({
  txid: 'a'.repeat(64), kind: 'received', amountZat: 0, feeZat: null, height: 1, timestamp: day('2026-10-01'),
  memo: null, pool: 'orchard', status: 'confirmed', complete: true, ...p,
});
const prices = Object.assign({ '2026-10-01': 300, '2026-10-02': 310 }, { [KZT]: { '2026-10-01': 150_000, '2026-10-02': 155_000 } });

const TXS: RawTx[] = [
  tx({ txid: '1'.repeat(64), amountZat: 250_000_000, height: 1 }),
  tx({ txid: '2'.repeat(64), kind: 'sent', amountZat: 80_000_000, feeZat: 15_000, height: 2, timestamp: day('2026-10-02') }),
  tx({ txid: '3'.repeat(64), kind: 'internal', amountZat: 50_000_000, feeZat: 10_000, height: 3, timestamp: day('2026-10-02') }),
  tx({ txid: '4'.repeat(64), kind: 'sent', amountZat: 20_000_000, feeZat: 10_000, height: null, timestamp: null, status: 'pending' }),
];

describe('buildBook', () => {
  const book = buildBook(buildReport(TXS, prices).rows, TXS);

  it('counts income, expense and every fee, keeps internal and pending outside the totals', () => {
    expect(book.totals.in.z).toBe(250_000_000n);
    expect(book.totals.out.z).toBe(-80_000_000n);
    expect(book.totals.fee.z).toBe(-25_000n); // expense fee + internal transfer fee, not the pending one
    expect(book.net.z).toBe(250_000_000n - 80_000_000n - 25_000n);
    expect(book.counts).toEqual({ inTotals: 2, internal: 1, pending: 1, partial: 0, feeUnknown: 0 });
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
    const b = buildBook(buildReport(noRate, prices).rows, noRate);
    expect(b.totals.in).toEqual({ z: 100_000_000n, k: 0n, u: 0n });
    expect(b.missingK).toBe(1);
    expect(b.missingU).toBe(1);
  });

  it('marks incomplete rows and unknown fees of our own payments', () => {
    const rows = [tx({ complete: false, amountZat: 1 }), tx({ txid: 'b'.repeat(64), kind: 'sent', amountZat: 5, feeZat: null, height: 2 })];
    const b = buildBook(buildReport(rows, prices).rows, rows);
    expect(b.counts.partial).toBe(1);
    expect(b.counts.feeUnknown).toBe(1);
    expect(b.lines.find((l) => l.feeUnknown)?.fee).toBeNull();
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
    expect(minorText(5n, 'kk', 'neg')).toBe('0,05');
  });

  it('parses its own output back to integers', () => {
    for (const v of [-36_658_230n, 165_003n, 0n, 1n]) expect(parseFigure(minorText(v, 'ru'))).toBe(v);
    for (const v of [-250_000_000n, 123_456_789_012n]) expect(parseFigure(zecText(v, 'en'))).toBe(v);
  });

  it('dates are numeric and short', () => {
    expect(dayText('2026-10-20', 'ru')).toBe('20.10.2026');
    expect(dayText('2026-10-20', 'en')).toBe('2026-10-20');
    expect(dayText('', 'kk')).toBe('');
  });
});
