import type { Currency, LedgerReport, LedgerRow, Network } from '../types';
import type { NumberFormat, Sheet } from './xlsx';
import type { PricedRow } from './report';

/** USD columns always; the chosen currency gets its own pair (price_eur, amount_eur...) unless it is USD. */
function headers(currency: Currency): string[] {
  const local = currency === 'USD' ? [] : [`price_${currency.toLowerCase()}`, `amount_${currency.toLowerCase()}`];
  return ['date', 'type', 'amount_zec', 'fee_zec', 'price_usd', 'amount_usd', ...local,
    'memo', 'txid', 'height', 'pool', 'status', 'complete', 'price_provisional'];
}

export function explorerUrl(txid: string, network: Network): string {
  return network === 'main'
    ? `https://mainnet.zcashexplorer.app/transactions/${txid}`
    : `https://testnet.zcashexplorer.app/transactions/${txid}`;
}

/** RFC 4180 quoting. Text fields can contain spreadsheet formulas, even after whitespace. */
export function csvField(value: unknown, forceText = false): string {
  let s = value == null ? '' : String(value);
  const numeric = !forceText && /^-?\d+(\.\d+)?$/.test(s);
  if (!numeric && /^(?:[\t\r\n]|[\s\x00-\x1f]*[=+@-])/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csvRow(row: LedgerRow & Partial<PricedRow>, currency: Currency, names: string[]): string {
  const fields = [
    row.date, row.category, row.amountZec.toFixed(8),
    row.feeKnown === false ? '' : row.feeZec.toFixed(8),
    row.priceUsd?.toFixed(2), row.amountUsd?.toFixed(2),
    ...(currency === 'USD' ? [] : [row.priceFiat?.toFixed(4), row.amountFiat?.toFixed(2)]),
    row.memo, row.txid, row.height, row.pool, row.status, row.complete, row.provisionalPrice ? true : '',
  ];
  return fields.map((value, i) => csvField(value, names[i] === 'memo')).join(',');
}

export function toCsv(report: LedgerReport & { currency?: Currency }, _network?: Network): string {
  const currency = report.currency ?? 'USD';
  const names = headers(currency);
  const lines = [names.join(','), ...report.rows.map((row) => csvRow(row, currency, names))];
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/**
 * Same columns as the CSV, as an Excel sheet: numbers stay numbers (8 decimals for ZEC),
 * text stays text. Opens in columns in any Excel locale, unlike a comma CSV.
 */
export function ledgerSheet(report: LedgerReport & { currency?: Currency }): Sheet {
  const currency = report.currency ?? 'USD';
  const names = headers(currency);
  const local: NumberFormat[] = currency === 'USD' ? [] : ['rate', 'money'];
  const formats: NumberFormat[] = ['text', 'text', 'zec', 'zec', 'money', 'money', ...local,
    'text', 'text', 'int', 'text', 'text', 'text', 'text'];
  const widths = [12, 10, 14, 12, 11, 12, ...(currency === 'USD' ? [] : [13, 14]), 32, 66, 10, 10, 11, 10, 10];
  const rows = report.rows.map((row: LedgerRow & Partial<PricedRow>) => [
    row.date, row.category, round(row.amountZec, 8),
    row.feeKnown === false ? null : round(row.feeZec, 8),
    round(row.priceUsd, 2), round(row.amountUsd, 2),
    ...(currency === 'USD' ? [] : [round(row.priceFiat, 4), round(row.amountFiat, 2)]),
    row.memo, row.txid, row.height, row.pool, row.status, String(row.complete),
    row.provisionalPrice ? 'true' : '',
  ]);
  return { name: 'Zcash Ledger', headers: names, formats, rows, widths };
}

function round(n: number | null | undefined, digits: number): number | null {
  return n == null || !Number.isFinite(n) ? null : Number(n.toFixed(digits));
}
