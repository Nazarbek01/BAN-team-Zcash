import type { LedgerReport, Network } from '../types';

const HEADERS = [
  'Date (UTC)', 'Category', 'Amount ZEC', 'Fee ZEC', 'ZEC/USD', 'Amount USD', 'Fee USD',
  'Balance ZEC', 'Memo / purpose', 'Status', 'Block', 'Pool', 'Txid', 'Explorer',
];

export function explorerUrl(txid: string, network: Network): string {
  return network === 'main'
    ? `https://mainnet.zcashexplorer.app/transactions/${txid}`
    : `https://testnet.zcashexplorer.app/transactions/${txid}`;
}

/** RFC 4180 field quoting + protection against spreadsheet formula injection (memos are untrusted). */
export function csvField(value: unknown): string {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(report: LedgerReport, network: Network): string {
  const lines = [HEADERS.join(',')];
  for (const r of report.rows) {
    lines.push([
      r.date, r.category, r.amountZec.toFixed(8), r.feeZec.toFixed(8),
      r.priceUsd?.toFixed(2) ?? '', r.amountUsd?.toFixed(2) ?? '', r.feeUsd?.toFixed(2) ?? '',
      r.balanceZec.toFixed(8), r.memo, r.status, r.height ?? '', r.pool, r.txid,
      explorerUrl(r.txid, network),
    ].map(csvField).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
