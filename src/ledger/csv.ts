import type { LedgerReport, LedgerRow, Network } from '../types';
import type { PricedRow } from './report';

const HEADERS = [
  'date', 'type', 'amount_zec', 'fee_zec', 'price_usd', 'amount_usd', 'price_kzt',
  'amount_kzt', 'memo', 'txid', 'height', 'pool', 'status', 'complete', 'price_provisional',
];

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

function csvRow(row: LedgerRow & Partial<PricedRow>): string {
  const fields = [
    row.date, row.category, row.amountZec.toFixed(8),
    row.feeKnown === false ? '' : row.feeZec.toFixed(8),
    row.priceUsd?.toFixed(2), row.amountUsd?.toFixed(2),
    row.priceKzt?.toFixed(4), row.amountKzt?.toFixed(2),
    row.memo, row.txid, row.height, row.pool, row.status, row.complete, row.provisionalPrice ? true : '',
  ];
  return fields.map((value, i) => csvField(value, HEADERS[i] === 'memo')).join(',');
}

export function toCsv(report: LedgerReport, _network?: Network): string {
  const lines = [HEADERS.join(','), ...report.rows.map(csvRow)];
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}
