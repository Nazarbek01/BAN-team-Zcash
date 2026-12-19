/**
 * Contracts between modules. Change only after agreeing in the team chat:
 * Chain (src/chain) produces RawTx[], Ledger (src/ledger) turns them into a
 * LedgerReport, UI (src/ui) renders the report.
 */

export type Network = 'main' | 'test';

/** One wallet transaction as seen through the viewing key. Produced by a Scanner. */
export interface RawTx {
  /** Hex transaction id (as shown in block explorers). */
  txid: string;
  /**
   * received: money came in from someone else.
   * sent:     money went out to someone else.
   * internal: the wallet moved money to itself (shielding, pool migration,
   *           a payment that only produced change). Not income, not expense.
   */
  kind: 'received' | 'sent' | 'internal';
  /**
   * Always >= 0, in zatoshis (1 ZEC = 100_000_000 zat).
   * received: value that arrived from outside.
   * sent:     value paid to outside recipients, EXCLUDING fee and EXCLUDING change.
   * internal: value moved inside the wallet (informational).
   */
  amountZat: number;
  /** Fee paid by this wallet in zatoshis; null when unknown or not paid by us. */
  feeZat: number | null;
  /** Block height, null while pending. */
  height: number | null;
  /** Block time, unix seconds. null while pending. */
  timestamp: number | null;
  /** Decoded text memo(s), joined by "\n". null when none. Untrusted text: render as text only. */
  memo: string | null;
  pool: 'orchard' | 'sapling' | 'transparent' | 'ironwood' | 'mixed' | 'unknown';
  status: 'confirmed' | 'pending' | 'expired';
  /**
   * true: the full transaction was downloaded and decrypted (memo, outgoing amounts and
   * fee are known). false/undefined: compact-block scan only, so a payment may be
   * missing its memo or look smaller than it was. The UI marks such rows "incomplete".
   */
  complete?: boolean;
}

export interface ScanOptions {
  /** Unified Full Viewing Key (uview1... on mainnet, uviewtest1... on testnet). */
  ufvk: string;
  /** Block height the wallet was created at. Scanning starts here. */
  birthdayHeight: number;
  network: Network;
}

export interface ScanProgress {
  stage: 'init' | 'syncing' | 'enhancing' | 'reading' | 'done';
  /** Human readable status line for the UI. */
  message: string;
  /** 0..1 when known. */
  ratio?: number;
}

export interface Scanner {
  readonly name: string;
  scan(opts: ScanOptions, onProgress: (p: ScanProgress) => void): Promise<RawTx[]>;
}

// ---------- Ledger -> UI ----------

export type Category = 'income' | 'expense' | 'transfer';

/** Daily ZEC/USD closing prices keyed by UTC date "YYYY-MM-DD". */
export type PriceTable = Record<string, number>;

export interface LedgerRow {
  txid: string;
  /** UTC date "YYYY-MM-DD", or "" when pending. */
  date: string;
  timestamp: number | null;
  category: Category;
  /** Signed effect on the books, excluding fee: + income, - expense, 0 transfer. */
  amountZec: number;
  /** Fee paid, >= 0. */
  feeZec: number;
  /** Change of the wallet balance: amountZec - feeZec. */
  balanceDeltaZec: number;
  /** Running balance after this tx (chronological order). */
  balanceZec: number;
  priceUsd: number | null;
  amountUsd: number | null;
  feeUsd: number | null;
  /** ZEC in the report's chosen currency on that UTC day (USD close × USD/X), null when unknown. */
  priceFiat: number | null;
  amountFiat: number | null;
  feeFiat: number | null;
  /** false when the chain did not tell us the fee (feeZec is then 0, not "free"). */
  feeKnown: boolean;
  /** Copied from RawTx.complete. */
  complete?: boolean;
  memo: string;
  height: number | null;
  pool: RawTx['pool'];
  status: RawTx['status'];
}

export interface Totals {
  incomeZec: number;
  expenseZec: number;
  feesZec: number;
  transfersCount: number;
  netZec: number;
  incomeUsd: number;
  expenseUsd: number;
  feesUsd: number;
  /** Rows that had no price (USD totals exclude them). */
  missingPrices: number;
  incomeFiat: number;
  expenseFiat: number;
  feesFiat: number;
  missingFiatPrices: number;
}

export interface MonthTotals {
  /** "YYYY-MM" */
  month: string;
  incomeZec: number;
  expenseZec: number;
  feesZec: number;
  incomeUsd: number;
  expenseUsd: number;
  feesUsd: number;
  incomeFiat: number;
  expenseFiat: number;
  feesFiat: number;
}

/** Fiat currencies offered for the books. USD is the default. */
export type Currency = 'USD' | 'EUR' | 'GBP' | 'RUB' | 'KZT' | 'UAH' | 'TRY' | 'INR' | 'BRL' | 'CNY' | 'JPY';

export interface LedgerReport {
  rows: LedgerRow[];
  totals: Totals;
  byMonth: MonthTotals[];
}
