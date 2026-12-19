import type { Currency, LedgerReport, LedgerRow, Network } from '../types';
import type { Cell, NumberFormat, Sheet } from './xlsx';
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

/** Words for the Excel export, in the page language. Missing keys fall back to CSV names. */
export interface SheetLabels {
  sheet?: string;
  /** By CSV column name (price_fiat / amount_fiat for the chosen currency); "{cur}" becomes its code. */
  headers?: Partial<Record<string, string>>;
  /** By category / status value, plus "yes", "no", "total". */
  values?: Partial<Record<string, string>>;
}

type Row = LedgerRow & Partial<PricedRow>;

/**
 * Same columns as the CSV, as an Excel sheet: real dates, numbers stay numbers (8 decimals
 * for ZEC), headers and values in the page language, and a total row over confirmed rows.
 * Opens in columns in any Excel locale, unlike a comma CSV.
 */
export function ledgerSheet(report: LedgerReport & { currency?: Currency }, labels: SheetLabels = {}): Sheet {
  const currency = report.currency ?? 'USD';
  const fiat = currency !== 'USD';
  const code = currency.toLowerCase();
  const word = (v: string) => labels.values?.[v] ?? v;
  const title = (n: string) => {
    const key = fiat ? n.replace(`_${code}`, '_fiat') : n;
    return (labels.headers?.[key] ?? n).replace('{cur}', currency);
  };
  const fiatFormats: NumberFormat[] = fiat ? ['rate', 'money'] : [];
  const formats: NumberFormat[] = ['date', 'text', 'zec', 'zec', 'money', 'money', ...fiatFormats,
    'wrap', 'text', 'int', 'text', 'text', 'text', 'text'];
  const widths = [12, 20, 15, 13, 13, 14, ...(fiat ? [15, 15] : []), 40, 20, 11, 10, 13, 10, 12];
  const rows = report.rows.map((row: Row) => [
    row.date, word(row.category), round(row.amountZec, 8),
    row.feeKnown === false ? null : round(row.feeZec, 8),
    round(row.priceUsd, 2), round(row.amountUsd, 2),
    ...(fiat ? [round(row.priceFiat, 4), round(row.amountFiat, 2)] : []),
    row.memo, row.txid, row.height, row.pool, word(row.status), word(row.complete ? 'yes' : 'no'),
    row.provisionalPrice ? word('yes') : '',
  ]);
  const confirmed = report.rows.filter((r: Row) => r.status === 'confirmed') as Row[];
  const sum = (pick: (r: Row) => number | null | undefined, digits: number) =>
    round(confirmed.reduce((n, r) => n + (pick(r) ?? 0), 0), digits);
  const total: Cell[] = [
    word('total'), null, sum((r) => r.amountZec, 8), sum((r) => (r.feeKnown === false ? 0 : r.feeZec), 8),
    null, sum((r) => r.amountUsd, 2), ...(fiat ? [null, sum((r) => r.amountFiat, 2)] : []),
    null, null, null, null, null, null, null,
  ];
  return { name: labels.sheet ?? 'Zcash Ledger', headers: headers(currency).map(title), formats, rows, widths, total };
}

function round(n: number | null | undefined, digits: number): number | null {
  return n == null || !Number.isFinite(n) ? null : Number(n.toFixed(digits));
}
