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
  /** By column name (price_fiat / amount_fiat / fee_fiat for the chosen currency); "{cur}" becomes its code. */
  headers?: Partial<Record<string, string>>;
  /** By category / status / pool value, plus "yes", "no", "total". */
  values?: Partial<Record<string, string>>;
}

type Row = LedgerRow & Partial<PricedRow>;

/**
 * Same columns as the CSV, as an Excel sheet: real dates, numbers stay numbers (8 decimals
 * for ZEC), headers and values in the page language, and a total row over all rows (pending included, like the screen).
 * Opens in columns in any Excel locale, unlike a comma CSV.
 */
export function ledgerSheet(report: LedgerReport & { currency?: Currency }, labels: SheetLabels = {}): Sheet {
  const currency = report.currency ?? 'USD';
  const fiat = currency !== 'USD';
  const word = (v: string) => labels.values?.[v] ?? v;
  // The CSV columns plus what an accountant reconciles against the screen: running balance and fee in money.
  const names = ['date', 'type', 'amount_zec', 'fee_zec', 'balance_zec', 'price_usd', 'amount_usd', 'fee_usd',
    ...(fiat ? ['price_fiat', 'amount_fiat', 'fee_fiat'] : []),
    'memo', 'txid', 'height', 'pool', 'status', 'complete', 'price_provisional'];
  const title = (n: string) => (labels.headers?.[n] ?? n.replace('_fiat', `_${currency.toLowerCase()}`)).replace('{cur}', currency);
  const formats: NumberFormat[] = ['date', 'text', 'zec', 'zec', 'zec', 'money', 'money', 'money',
    ...(fiat ? ['rate', 'money', 'money'] as NumberFormat[] : []),
    'wrap', 'text', 'int', 'text', 'text', 'text', 'text'];
  const widths = [12, 20, 15, 13, 15, 13, 14, 13, ...(fiat ? [15, 15, 14] : []), 40, 20, 11, 11, 13, 10, 12];
  const rows = report.rows.map((row: Row) => [
    row.date, word(row.category), round(row.amountZec, 8),
    row.feeKnown === false ? null : round(row.feeZec, 8),
    round(row.balanceZec, 8),
    round(row.priceUsd, 2), round(row.amountUsd, 2), row.feeKnown === false ? null : round(row.feeUsd, 2),
    ...(fiat ? [round(row.priceFiat, 4), round(row.amountFiat, 2), row.feeKnown === false ? null : round(row.feeFiat, 2)] : []),
    row.memo, row.txid, row.height, word(row.pool), word(row.status), word(row.complete ? 'yes' : 'no'),
    row.provisionalPrice ? word('yes') : '',
  ]);
  // Same rule as the totals on screen: confirmed rows only. A pending tx is listed above but can
  // still expire, so it is not in the total (the label says "confirmed").
  const all = (report.rows as Row[]).filter((r) => r.status !== 'pending');
  const sum = (pick: (r: Row) => number | null | undefined, digits: number) =>
    round(all.reduce((n, r) => n + (pick(r) ?? 0), 0), digits);
  const fee = (pick: (r: Row) => number | null | undefined) => (r: Row) => (r.feeKnown === false ? 0 : pick(r));
  const total: Cell[] = [
    word('total'), null, sum((r) => r.amountZec, 8), sum(fee((r) => r.feeZec), 8), null,
    null, sum((r) => r.amountUsd, 2), sum(fee((r) => r.feeUsd), 2),
    ...(fiat ? [null, sum((r) => r.amountFiat, 2), sum(fee((r) => r.feeFiat), 2)] : []),
    null, null, null, null, null, null, null,
  ];
  return { name: labels.sheet ?? 'Zcash Ledger', headers: names.map(title), formats, rows, widths, total };
}

function round(n: number | null | undefined, digits: number): number | null {
  return n == null || !Number.isFinite(n) ? null : Number(n.toFixed(digits));
}
