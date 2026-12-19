import type { Currency, LedgerReport, LedgerRow, Network } from '../types';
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
