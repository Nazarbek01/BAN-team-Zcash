import { describe, expect, it } from 'vitest';
import { crc32, toXlsx, xmlText, zipStored } from './xlsx';
import { ledgerSheet } from './csv';
import { taxSheet, buildTaxReport } from './tax';
import { buildReport } from './report';
import type { PricedRow } from './report';
import type { RawTx } from '../types';

const dec = new TextDecoder();

/** Reads a stored (uncompressed) zip back: name -> text. */
function unzip(bytes: Uint8Array): Map<string, string> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Map<string, string>();
  let at = 0;
  while (v.getUint32(at, true) === 0x04034b50) {
    const size = v.getUint32(at + 18, true);
    const nameLen = v.getUint16(at + 26, true);
    const name = dec.decode(bytes.subarray(at + 30, at + 30 + nameLen));
    const data = bytes.subarray(at + 30 + nameLen, at + 30 + nameLen + size);
    expect(crc32(data)).toBe(v.getUint32(at + 14, true));
    out.set(name, dec.decode(data));
    at += 30 + nameLen + size;
  }
  return out;
}

describe('xlsx writer', () => {
  it('crc32 matches the reference value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('writes a zip with the parts Excel needs', () => {
    const files = unzip(toXlsx({ name: 'S', headers: ['a'], formats: ['text'], rows: [['x']] }));
    expect([...files.keys()]).toEqual([
      '[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels',
      'xl/styles.xml', 'xl/worksheets/sheet1.xml',
    ]);
    const end = zipStored([]);
    expect(new DataView(end.buffer).getUint32(0, true)).toBe(0x06054b50);
  });

  it('keeps formulas and markup in memos as plain escaped text', () => {
    const sheet = unzip(toXlsx({
      name: 'S', headers: ['memo', 'n'], formats: ['text', 'money'],
      rows: [['=HYPERLINK("http://x")<b>&', 12.5], ['Оплата за дизайн', null]],
    })).get('xl/worksheets/sheet1.xml')!;
    expect(sheet).toContain('<t xml:space="preserve">=HYPERLINK(&quot;http://x&quot;)&lt;b&gt;&amp;</t>');
    expect(sheet).not.toContain('<f>');
    expect(sheet).toContain('<c r="B2" s="3"><v>12.5</v></c>');
    expect(sheet).toContain('Оплата за дизайн');
    expect(xmlText('a\u0001b')).toBe('ab');
  });

  it('journal sheet has the CSV columns with numbers as numbers', () => {
    const tx: RawTx = {
      txid: 'ab', kind: 'received', amountZat: 12_500_000, feeZat: null, height: 10,
      timestamp: Date.UTC(2026, 11, 19) / 1000, memo: '=1+1', pool: 'orchard', status: 'confirmed',
    };
    const report = buildReport([tx], { '2026-12-19': 685.64 }, {}, 'USD');
    const s = ledgerSheet(report);
    expect(s.headers.slice(0, 8)).toEqual(['date', 'type', 'amount_zec', 'fee_zec', 'balance_zec', 'price_usd', 'amount_usd', 'fee_usd']);
    expect(s.rows[0].slice(0, 9)).toEqual(['2026-12-19', 'income', 0.125, null, 0.125, 685.64, 85.71, null, '=1+1']);
    expect(s.total?.slice(0, 8)).toEqual(['total', null, 0.125, 0, null, null, 85.71, 0]);
  });

  it('journal sheet adds the fee in the chosen currency and leaves pending rows out of the total, as on screen', () => {
    const day = Date.UTC(2026, 11, 19) / 1000;
    const txs: RawTx[] = [
      { txid: 'a1', kind: 'received', amountZat: 100_000_000, feeZat: null, height: 10, timestamp: day, memo: null, pool: 'orchard', status: 'confirmed' },
      { txid: 'a2', kind: 'sent', amountZat: 10_000_000, feeZat: 10_000, height: null, timestamp: null, memo: null, pool: 'mixed', status: 'pending' },
    ];
    const prices = { '2026-12-19': 100 } as unknown as Parameters<typeof buildReport>[1];
    const s = ledgerSheet(buildReport(txs, prices, {}, 'USD'), { values: { mixed: 'Смешанный' } });
    expect(s.rows).toHaveLength(2);
    expect(s.total?.[2]).toBe(1);
    expect(s.total?.[3]).toBe(0);
    expect(s.rows[1][s.headers.indexOf('pool')]).toBe('Смешанный');
  });

  it('tax sheet keeps the header currency and numeric money', () => {
    const rows = [{ date: '2026-12-19', category: 'income', amountZec: 1, feeZec: 0, feeKnown: true,
      complete: true, status: 'confirmed', amountFiat: 100, feeFiat: 0 }] as unknown as PricedRow[];
    const s = taxSheet(buildTaxReport(rows, 'month'), 'en', false, 'EUR');
    expect(s.headers).toContain('Income EUR');
    expect(s.rows[0][0]).toBe(2026);
    expect(s.rows[0][5]).toBe(100);
  });
});

describe('xlsx dates and totals', () => {
  it('writes ISO dates as Excel serial days and a bold total row', async () => {
    const { excelDate } = await import('./xlsx');
    expect(excelDate('1900-03-01')).toBe(61);
    expect(excelDate('2026-12-19')).toBe(46375);
    expect(excelDate('not a date')).toBeNull();
    const sheet = unzip(toXlsx({
      name: 'S', headers: ['d', 'n'], formats: ['date', 'money'], rows: [['2026-12-19', 1]], total: ['Total', 1],
    })).get('xl/worksheets/sheet1.xml')!;
    expect(sheet).toContain('<c r="A2" s="6"><v>46375</v></c>');
    expect(sheet).toContain('<c r="B3" s="10"><v>1</v></c>');
    expect(sheet).toContain('<autoFilter ref="A1:B2"/>');
  });
});
