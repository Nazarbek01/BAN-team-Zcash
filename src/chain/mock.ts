import type { PriceTable, RawTx, Scanner } from '../types';

/**
 * Sample data for demo mode and for developing UI/Ledger without a key.
 * A small design studio in Almaty paid in shielded ZEC. Not real transactions.
 * TODO(team): replace with a snapshot of a real testnet scan (real txids) once the scanner works.
 */
const day = (iso: string) => Math.floor(Date.parse(iso) / 1000);
const zec = (n: number) => Math.round(n * 1e8);
const fakeTxid = (n: number) => n.toString(16).padStart(8, '0').repeat(8);

export const SAMPLE_TXS: RawTx[] = [
  { txid: fakeTxid(0xa1), kind: 'received', amountZat: zec(2.5), feeZat: null, height: 3_520_100, timestamp: day('2026-10-03T09:12:00Z'), memo: 'Invoice #101 - logo design, Kazakh Coffee LLP', pool: 'orchard', status: 'confirmed' },
  { txid: fakeTxid(0xa2), kind: 'received', amountZat: zec(1.2), feeZat: null, height: 3_548_900, timestamp: day('2026-10-14T15:40:00Z'), memo: 'Invoice #102 - website landing page', pool: 'orchard', status: 'confirmed' },
  { txid: fakeTxid(0xa3), kind: 'sent', amountZat: zec(0.8), feeZat: 15_000, height: 3_560_210, timestamp: day('2026-10-20T08:05:00Z'), memo: 'Coworking rent October', pool: 'orchard', status: 'confirmed' },
  { txid: fakeTxid(0xa4), kind: 'internal', amountZat: zec(0.5), feeZat: 10_000, height: 3_575_000, timestamp: day('2026-10-28T12:00:00Z'), memo: null, pool: 'mixed', status: 'confirmed' },
  { txid: fakeTxid(0xa5), kind: 'received', amountZat: zec(3.1), feeZat: null, height: 3_640_400, timestamp: day('2026-11-09T10:30:00Z'), memo: 'Invoice #103 - brand book, Steppe Tours', pool: 'ironwood', status: 'confirmed' },
  { txid: fakeTxid(0xa6), kind: 'sent', amountZat: zec(0.35), feeZat: 15_000, height: 3_690_800, timestamp: day('2026-11-18T17:20:00Z'), memo: 'Figma + Adobe subscriptions', pool: 'ironwood', status: 'confirmed' },
  { txid: fakeTxid(0xa7), kind: 'sent', amountZat: zec(1.0), feeZat: 20_000, height: 3_760_300, timestamp: day('2026-12-01T09:00:00Z'), memo: 'Freelancer payout - illustrations', pool: 'ironwood', status: 'confirmed' },
  { txid: fakeTxid(0xa8), kind: 'received', amountZat: zec(0.75), feeZat: null, height: 3_820_050, timestamp: day('2026-12-12T14:45:00Z'), memo: 'Invoice #104 - social media pack', pool: 'ironwood', status: 'confirmed' },
  { txid: fakeTxid(0xa9), kind: 'sent', amountZat: zec(0.2), feeZat: 10_000, height: null, timestamp: null, memo: 'Domain renewal', pool: 'ironwood', status: 'pending' },
];

/** Sample prices so demo mode works offline. Illustrative values, not market data. */
export const SAMPLE_PRICES: PriceTable = {
  '2026-10-03': 312.4, '2026-10-14': 298.15, '2026-10-20': 305.8, '2026-10-28': 321.0,
  '2026-11-09': 356.25, '2026-11-18': 342.9, '2026-12-01': 329.5, '2026-12-12': 338.7,
};

export const mockScanner: Scanner = {
  name: 'sample',
  async scan(_opts, onProgress) {
    const steps = ['Connecting (sample data)…', 'Scanning blocks…', 'Decrypting memos…'];
    for (const [i, message] of steps.entries()) {
      onProgress({ stage: 'syncing', message, ratio: i / steps.length });
      await new Promise((r) => setTimeout(r, 350));
    }
    onProgress({ stage: 'done', message: 'Done', ratio: 1 });
    return structuredClone(SAMPLE_TXS);
  },
};
