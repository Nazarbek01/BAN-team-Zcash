/**
 * Plan B in the UI: read a JSON file with RawTx[] and expose it as a Scanner.
 *
 * The real validator is `ImportScanner` in src/chain/import.ts (owned by Ledger).
 * Until it lands, this keeps a minimal check so the button works; when it does,
 * replace `parseRawTxJson` with the Ledger one and keep the rest.
 */
import type { RawTx, Scanner } from '../types';

const KINDS = ['received', 'sent', 'internal'];
const POOLS = ['orchard', 'sapling', 'transparent', 'ironwood', 'mixed', 'unknown'];
const STATUSES = ['confirmed', 'pending', 'expired'];

const isNatOrNull = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 0);

/** Throws an Error whose message names the first bad row and field (no values). */
export function parseRawTxJson(text: string): RawTx[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('import: not valid JSON');
  }
  const list = Array.isArray(data) ? data : (data as { transactions?: unknown })?.transactions;
  if (!Array.isArray(list)) throw new Error('import: expected an array of RawTx');
  return list.map((x, i) => {
    const t = x as Record<string, unknown>;
    const bad = (field: string) => new Error(`import: row ${i + 1}, field "${field}"`);
    if (typeof t?.txid !== 'string' || !t.txid) throw bad('txid');
    if (!KINDS.includes(t.kind as string)) throw bad('kind');
    if (!Number.isInteger(t.amountZat) || (t.amountZat as number) < 0) throw bad('amountZat');
    if (!isNatOrNull(t.feeZat ?? null)) throw bad('feeZat');
    if (!isNatOrNull(t.height ?? null)) throw bad('height');
    if (!isNatOrNull(t.timestamp ?? null)) throw bad('timestamp');
    if (t.memo != null && typeof t.memo !== 'string') throw bad('memo');
    const pool = POOLS.includes(t.pool as string) ? (t.pool as RawTx['pool']) : 'unknown';
    const status = STATUSES.includes(t.status as string) ? (t.status as RawTx['status']) : 'confirmed';
    return {
      txid: t.txid,
      kind: t.kind as RawTx['kind'],
      amountZat: t.amountZat as number,
      feeZat: (t.feeZat ?? null) as number | null,
      height: (t.height ?? null) as number | null,
      timestamp: (t.timestamp ?? null) as number | null,
      memo: (t.memo as string | null) || null,
      pool,
      status,
    };
  });
}

export function fileScanner(file: File): Scanner {
  return {
    name: 'import',
    async scan(_opts, onProgress) {
      onProgress({ stage: 'reading', message: file.name, ratio: 0.5 });
      const txs = parseRawTxJson(await file.text());
      onProgress({ stage: 'done', message: file.name, ratio: 1 });
      return txs;
    },
  };
}
