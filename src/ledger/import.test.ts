import { describe, expect, it, vi } from 'vitest';
import { ImportScanner, parseTransactions } from '../chain/import';
import { SAMPLE_PRICES, SAMPLE_TXS } from '../chain/mock';
import type { Scanner } from '../types';
import { buildReport } from './report';

const example = SAMPLE_TXS[0];

describe('JSON import', () => {
  it('reads a browser file locally and reports progress through Scanner', async () => {
    const scanner: Scanner = new ImportScanner(new Blob([JSON.stringify(SAMPLE_TXS)]));
    const progress = vi.fn();
    const rows = await scanner.scan({ network: 'test', birthdayHeight: 0, ufvk: '' }, progress);
    expect(progress.mock.calls.map(([p]) => p.stage)).toEqual(['reading', 'done']);
    expect(rows).toEqual(SAMPLE_TXS);
    expect(buildReport(rows, SAMPLE_PRICES).totals.netZec).toBe(5.1993);
  });

  it('supports UTF-8 BOM, Unicode memos and optional completeness, dropping unknown keys', async () => {
    const row = { ...example, memo: 'Қызмет ақысы\n#2', complete: false };
    const scanner = new ImportScanner('\uFEFF' + JSON.stringify([{ ...row, extra: 'private' }]));
    expect(await scanner.scan()).toEqual([row]);
    expect(parseTransactions('[]')).toEqual([]);
  });

  it('rejects a malformed document without exposing its contents', () => {
    expect(() => parseTransactions('private data')).toThrow(/^Invalid JSON\. Select a UTF-8 transaction file\.$/);
    expect(() => parseTransactions('{}')).toThrow(/array/);
  });

  it('handles a file that becomes unavailable after selection', async () => {
    const file = new Blob();
    vi.spyOn(file, 'text').mockRejectedValue(new Error('private path'));
    await expect(new ImportScanner(file).scan()).rejects.toThrow(/^Cannot read the selected file/);
  });

  it('rejects duplicate IDs including case variants', () => {
    const duplicate = { ...example, txid: example.txid.toUpperCase() };
    expect(() => parseTransactions(JSON.stringify([example, duplicate]))).toThrow(/2, txid: duplicate/);
  });

  it.each([
    ['txid', 'zz'], ['kind', 'payment'], ['pool', 'other'], ['status', null],
    ['amountZat', -1], ['amountZat', 0.5], ['amountZat', 2 ** 53], ['amountZat', '1'],
    ['feeZat', -1], ['feeZat', 1000], ['height', 1.5], ['timestamp', 1700000000000],
    ['memo', {}], ['memo', undefined], ['complete', 'false'],
  ])('rejects invalid %s (%j) with a row number and no partial import', async (field, value) => {
    const bad = { ...SAMPLE_TXS[1], [field as string]: value };
    const progress = vi.fn();
    const scanner = new ImportScanner(JSON.stringify([example, bad]));
    await expect(scanner.scan(undefined, progress)).rejects.toThrow(`Transaction 2, ${field}`);
    expect(progress).toHaveBeenCalledTimes(1);
  });
});
