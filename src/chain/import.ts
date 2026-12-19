import type { RawTx, Scanner, ScanOptions, ScanProgress } from '../types';

const kinds: readonly RawTx['kind'][] = ['received', 'sent', 'internal'];
const pools: readonly RawTx['pool'][] = [
  'orchard', 'sapling', 'transparent', 'ironwood', 'mixed', 'unknown',
];
const statuses: readonly RawTx['status'][] = ['confirmed', 'pending', 'expired'];

function isUint(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function isMember<T extends string>(value: unknown, choices: readonly T[]): value is T {
  return choices.some((choice) => choice === value);
}

export class TransactionError extends Error {
  constructor(readonly row: number, readonly field: string, reason: string) {
    super(`Transaction ${row}, ${field}: ${reason}.`);
  }
}

function parseRow(value: unknown, index: number, seen: Set<string>): RawTx {
  // Never echo file contents, including JSON parser diagnostics, into the UI or logs.
  const invalid = (field: string, reason: string) =>
    new TransactionError(index + 1, field, reason);
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalid('row', 'expected an object');
  }
  const { txid, kind, amountZat, feeZat, height, timestamp, memo, pool, status, complete } =
    value as Record<string, unknown>;
  if (typeof txid !== 'string' || !/^[a-f0-9]{64}$/i.test(txid)) {
    throw invalid('txid', 'expected 64 hexadecimal characters');
  }
  const id = txid.toLowerCase();
  if (seen.has(id)) throw invalid('txid', 'duplicate transaction');
  seen.add(id);
  if (!isMember(kind, kinds)) throw invalid('kind', kinds.join(', '));
  if (!isMember(pool, pools)) throw invalid('pool', pools.join(', '));
  if (!isMember(status, statuses)) throw invalid('status', statuses.join(', '));
  if (!isUint(amountZat)) throw invalid('amountZat', 'expected a non-negative safe integer');
  if (feeZat !== null && !isUint(feeZat)) {
    throw invalid('feeZat', 'expected a non-negative safe integer or null');
  }
  if (kind === 'received' && feeZat) throw invalid('feeZat', 'exclude the sender’s fee');
  if (height !== null && !isUint(height, 0xffffffff)) {
    throw invalid('height', 'expected a block height or null');
  }
  if (timestamp !== null && !isUint(timestamp, 0xffffffff)) {
    throw invalid('timestamp', 'expected Unix seconds or null');
  }
  if (memo !== null && typeof memo !== 'string') throw invalid('memo', 'expected text or null');
  if (complete !== undefined && typeof complete !== 'boolean') {
    throw invalid('complete', 'expected a boolean');
  }
  return {
    txid: id, kind, amountZat, feeZat, height, timestamp, memo, pool, status,
    ...(complete === undefined ? {} : { complete }),
  };
}

export function parseTransactions(json: string): RawTx[] {
  let data: unknown;
  try {
    data = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Invalid JSON. Select a UTF-8 transaction file.');
  }
  // Also accept the wrapper supported by the original file picker.
  if (data && typeof data === 'object' && 'transactions' in data) data = data.transactions;
  if (!Array.isArray(data)) throw new Error('Expected a JSON array of transactions.');
  const seen = new Set<string>();
  return data.map((row, i) => parseRow(row, i, seen));
}

/** Pass the selected File or its JSON text. Import requires no viewing key. */
export class ImportScanner implements Scanner {
  readonly name = 'import';

  constructor(private readonly source: Blob | string) {}

  async scan(_opts?: ScanOptions, onProgress?: (p: ScanProgress) => void): Promise<RawTx[]> {
    onProgress?.({ stage: 'reading', message: 'Reading transaction file…', ratio: 0 });
    let json: string;
    try {
      json = typeof this.source === 'string' ? this.source : await this.source.text();
    } catch {
      throw new Error('Cannot read the selected file. Choose a local JSON file and try again.');
    }
    const rows = parseTransactions(json);
    onProgress?.({ stage: 'done', message: `Imported ${rows.length} transactions.`, ratio: 1 });
    return rows;
  }
}
