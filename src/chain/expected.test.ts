import { describe, expect, it } from 'vitest';
import type { RawTx } from '../types';
import { buildReport } from '../ledger/report';
import { applyEnhanced, type EnhancedTx } from './webzjs';

/**
 * The team test wallet from fixtures/expected.md, as the scanner sees it:
 * - `compact`: what compact-block scanning reports (every row "received", payments show their change);
 * - `enhanced`: what enhance_transactions() in our WebZjs patch returns for the same txids.
 * After a live scan, compare the real RawTx[] with `expectedRows` below.
 */
const t0 = 1_797_660_000;
const row = (n: number, height: number, amountZat: number): RawTx => ({
  txid: `tx${n}`, kind: 'received', amountZat, feeZat: null, height,
  timestamp: t0 + n * 60, memo: null, pool: 'ironwood', status: 'confirmed',
});

const compact: RawTx[] = [
  row(1, 4761793, 12_500_000),
  row(2, 4761796, 9_998_000), // change of the 0.025 payment
  row(3, 4761800, 8_496_000), // change of the 0.015 payment
  row(4, 4761801, 1_000_000),
  row(5, 4761802, 8_994_000), // change of the self-transfer
];

const enhanced: EnhancedTx[] = [
  { txid: 'tx1', kind: 'received', amount: 12_500_000n, fee: null, memo: null },
  { txid: 'tx2', kind: 'sent', amount: 2_500_000n, fee: 2_000n, memo: 'Оплата за дизайн' },
  { txid: 'tx3', kind: 'sent', amount: 1_500_000n, fee: 2_000n, memo: 'Аренда' },
  { txid: 'tx4', kind: 'received', amount: 1_000_000n, fee: null, memo: 'Оплата от клиента' },
  { txid: 'tx5', kind: 'internal', amount: 500_000n, fee: 2_000n, memo: 'Перевод себе' },
];

/** fixtures/expected.md, one entry per row. */
const expectedRows = [
  { height: 4761793, category: 'income', amountZec: 0.125, feeZec: 0, memo: '', balanceZec: 0.125 },
  { height: 4761796, category: 'expense', amountZec: -0.025, feeZec: 0.00002, memo: 'Оплата за дизайн', balanceZec: 0.09998 },
  { height: 4761800, category: 'expense', amountZec: -0.015, feeZec: 0.00002, memo: 'Аренда', balanceZec: 0.08496 },
  { height: 4761801, category: 'income', amountZec: 0.01, feeZec: 0, memo: 'Оплата от клиента', balanceZec: 0.09496 },
  { height: 4761802, category: 'transfer', amountZec: 0, feeZec: 0.00002, memo: 'Перевод себе', balanceZec: 0.09494 },
];

describe('test wallet (fixtures/expected.md)', () => {
  const byTxid = new Map(enhanced.map((e) => [e.txid, e]));
  const txs = compact.map((tx) => applyEnhanced(tx, byTxid.get(tx.txid)));
  const report = buildReport(txs, {});

  it('matches every expected row', () => {
    expect(report.rows).toHaveLength(expectedRows.length);
    report.rows.forEach((r, i) => {
      const want = expectedRows[i];
      expect(r.height).toBe(want.height);
      expect(r.category).toBe(want.category);
      expect(r.amountZec).toBeCloseTo(want.amountZec, 8);
      expect(r.feeZec).toBeCloseTo(want.feeZec, 8);
      expect(r.memo).toBe(want.memo);
      expect(r.balanceZec).toBeCloseTo(want.balanceZec, 8);
      expect(r.complete).toBe(true);
    });
  });

  it('matches the expected totals; change is never income', () => {
    expect(report.totals.incomeZec).toBeCloseTo(0.135, 8);
    expect(report.totals.expenseZec).toBeCloseTo(0.04, 8);
    expect(report.totals.feesZec).toBeCloseTo(0.00006, 8);
    expect(report.totals.netZec).toBeCloseTo(0.09494, 8);
  });

  it('without enhancement every row is marked incomplete (bug guard)', () => {
    const raw = buildReport(compact.map((tx) => applyEnhanced(tx, undefined)), {});
    expect(raw.rows.every((r) => r.complete === false)).toBe(true);
  });
});
