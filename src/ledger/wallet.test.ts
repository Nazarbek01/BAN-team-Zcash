import { expect, it } from 'vitest';
import { ImportScanner } from '../chain/import';
import { buildReport } from './report';
import { toCsv } from './csv';

// Testnet worked example from fixtures/expected.md (ff41797). The published
// table omits txids and block times, so use synthetic IDs and leave dates unset.
it('reconciles the five Ironwood transactions with each expected wallet balance', async () => {
  const payments = [
    [4761793, 'received', 12_500_000, null, null],
    [4761796, 'sent', 2_500_000, 2_000, 'Оплата за дизайн'],
    [4761800, 'sent', 1_500_000, 2_000, 'Аренда'],
    [4761801, 'received', 1_000_000, null, 'Оплата от клиента'],
    [4761802, 'internal', 500_000, 2_000, 'Перевод себе'],
  ] as const;
  const input = payments.map(([height, kind, amountZat, feeZat, memo]) => ({
    txid: height.toString(16).padStart(64, '0'), kind, height, amountZat, feeZat, memo,
    pool: 'ironwood', status: 'confirmed', timestamp: null, complete: true,
  }));
  const txs = await new ImportScanner(JSON.stringify(input.reverse())).scan();
  const report = buildReport(txs, {}, {}, 'KZT');
  expect(report.rows.map(r => r.balanceZec)).toEqual([0.125, 0.09998, 0.08496, 0.09496, 0.09494]);
  expect(report.rows.map(r => r.amountZec)).toEqual([0.125, -0.025, -0.015, 0.01, 0]);
  expect(report.rows.map(r => r.category)).toEqual(['income', 'expense', 'expense', 'income', 'transfer']);
  expect(report.totals).toMatchObject({
    incomeZec: 0.135, expenseZec: 0.04, feesZec: 0.00006, netZec: 0.09494, transfersCount: 1,
  });
  const csv = toCsv(report, 'test');
  expect(csv).toContain('transfer,0.00000000,0.00002000,,,,,Перевод себе,');
  expect(csv).toContain(',4761796,ironwood,confirmed,true');
});
