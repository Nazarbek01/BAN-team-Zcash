import type { RawTx, ScanOptions, ScanProgress, Scanner } from '../types';
import { LIGHTWALLETD_URL } from './config';

/**
 * Real scanner: WebZjs (librustzcash compiled to WASM) running in this tab.
 * The viewing key is only passed to WASM in memory; it is never sent anywhere.
 *
 * The built WASM package lives in public/webzjs/ (see scripts/build-webzjs.sh).
 * It is loaded from a URL at runtime so Vite does not try to bundle it and the
 * worker scripts keep their relative paths.
 */
const WEBZJS_URL = '/webzjs/webzjs_wallet.js';

// Minimal typing of the parts of WebZjs we use.
interface HistoryEntry {
  txid: string;
  tx_type: number; // 0 Received, 1 Sent, 2 Shielded
  value: bigint | number;
  fee?: bigint | number | null;
  block_height?: number | null;
  status: number; // 0 Confirmed, 1 Pending, 2 Expired
  memo?: string | null;
  timestamp?: bigint | number | null;
  pool: string;
}
/** Summary of one fully decrypted transaction, from our patch. Amounts in zatoshis. */
export interface EnhancedTx {
  txid: string;
  kind: 'received' | 'sent' | 'internal';
  amount: number | bigint;
  fee?: number | bigint | null;
  memo?: string | null;
}
interface WebWalletT {
  create_account_view_ufvk(name: string, ufvk: string, birthday?: number): Promise<number>;
  sync(): Promise<void>;
  /**
   * Added in our fork (webzjs/ledger.patch): downloads full txs and decrypts them with
   * the viewing key. Returns one summary per tx (older builds returned a count).
   */
  enhance_transactions?: () => Promise<EnhancedTx[] | number>;
  get_latest_block(): Promise<bigint | number>;
  get_transaction_history(account: number, limit?: number, offset?: number): Promise<{
    transactions: HistoryEntry[] | unknown;
    has_more: boolean;
  }>;
}
interface WebZjsModule {
  default: (input?: unknown) => Promise<unknown>;
  initThreadPool: (n: number) => Promise<void>;
  WebWallet: new (
    network: string, url: string, minTrusted: number, minUntrusted: number, db: Uint8Array | null,
  ) => WebWalletT;
}

let modPromise: Promise<WebZjsModule> | null = null;

async function loadWebZjs(): Promise<WebZjsModule> {
  if (!crossOriginIsolated) {
    throw new Error(
      'This page is not cross-origin isolated (COOP/COEP headers missing), so WebZjs threads cannot start.',
    );
  }
  modPromise ??= (async () => {
    let mod: WebZjsModule;
    try {
      mod = await import(/* @vite-ignore */ WEBZJS_URL);
    } catch (e) {
      throw new Error(
        'WebZjs WASM is not installed in public/webzjs/. Run scripts/build-webzjs.sh (see README).',
        { cause: e },
      );
    }
    await mod.default();
    await mod.initThreadPool(Math.max(2, Math.min(navigator.hardwareConcurrency || 4, 8)));
    return mod;
  })();
  try {
    return await modPromise;
  } catch (e) {
    modPromise = null;
    throw e;
  }
}

const num = (v: bigint | number | null | undefined): number | null =>
  v == null ? null : Number(v);

export function mapEntry(e: HistoryEntry): RawTx {
  const kind = e.tx_type === 1 ? 'sent' : e.tx_type === 2 ? 'internal' : 'received';
  // Contract: amountZat excludes the fee. Upstream WebZjs never fills `fee`;
  // our fork (see scripts/build-webzjs.sh) fills it and keeps value fee-free.
  const fee = num(e.fee);
  const amount = Math.abs(num(e.value) ?? 0);
  const pools = ['orchard', 'sapling', 'transparent', 'ironwood', 'mixed'] as const;
  const pool = (pools as readonly string[]).includes(e.pool) ? (e.pool as RawTx['pool']) : 'unknown';
  return {
    txid: e.txid,
    kind,
    amountZat: amount,
    feeZat: fee,
    height: e.block_height ?? null,
    timestamp: num(e.timestamp),
    memo: e.memo && e.memo.trim() ? e.memo : null,
    pool,
    status: e.status === 1 ? 'pending' : e.status === 2 ? 'expired' : 'confirmed',
  };
}

/**
 * Compact scanning cannot see memos, payments to others or fees, so it reports a payment
 * as "received <change>". When the full transaction was decrypted, trust that instead.
 */
export function applyEnhanced(tx: RawTx, e: EnhancedTx | undefined): RawTx {
  if (!e) return { ...tx, complete: false };
  const fee = num(e.fee ?? null);
  return {
    ...tx,
    kind: e.kind,
    amountZat: num(e.amount) ?? 0,
    feeZat: e.kind === 'received' ? null : fee,
    memo: e.memo && e.memo.trim() ? e.memo : null,
    complete: true,
  };
}

export const webzjsScanner: Scanner = {
  name: 'webzjs',
  async scan(opts: ScanOptions, onProgress: (p: ScanProgress) => void): Promise<RawTx[]> {
    onProgress({ stage: 'init', message: 'Loading Zcash cryptography (WASM)…' });
    const mod = await loadWebZjs();

    const wallet = new mod.WebWallet(opts.network, LIGHTWALLETD_URL[opts.network], 1, 1, null);
    const account = await wallet.create_account_view_ufvk('ledger', opts.ufvk.trim(), opts.birthdayHeight);

    const tip = num(await wallet.get_latest_block()) ?? 0;
    const blocks = Math.max(0, tip - opts.birthdayHeight);
    const started = Date.now();
    onProgress({ stage: 'syncing', message: `Scanning ${blocks.toLocaleString()} blocks…` });
    // sync() holds the wallet lock until it finishes, so there is no exact
    // progress to poll; show elapsed time instead.
    const timer = setInterval(() => {
      const s = Math.round((Date.now() - started) / 1000);
      onProgress({ stage: 'syncing', message: `Scanning ${blocks.toLocaleString()} blocks… ${s}s` });
    }, 1000);
    try {
      await wallet.sync();
    } finally {
      clearInterval(timer);
    }

    let enhanced = new Map<string, EnhancedTx>();
    if (wallet.enhance_transactions) {
      onProgress({ stage: 'enhancing', message: 'Downloading full transactions for memos and fees…' });
      try {
        const res = await wallet.enhance_transactions();
        if (Array.isArray(res)) enhanced = new Map(res.map((e) => [e.txid, e]));
      } catch (e) {
        // Still show what compact scanning found; rows are marked incomplete.
        console.warn('Transaction enhancement failed; memos, payments and fees may be missing.', e);
      }
    }

    onProgress({ stage: 'reading', message: 'Reading history…' });
    const out: RawTx[] = [];
    for (let offset = 0; ; offset += 100) {
      const page = await wallet.get_transaction_history(account, 100, offset);
      const list = (Array.isArray(page.transactions) ? page.transactions : []) as HistoryEntry[];
      out.push(...list.map((e) => applyEnhanced(mapEntry(e), enhanced.get(e.txid))));
      if (!page.has_more || list.length === 0) break;
    }
    onProgress({ stage: 'done', message: `Found ${out.length} transactions`, ratio: 1 });
    return out;
  },
};
