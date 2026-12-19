/**
 * Pure checks for the key form, plus error classification and scrubbing.
 * No DOM, no network: unit-tested in validate.test.ts.
 */
import type { Network } from '../types';
import type { Key } from './i18n';

/** Sapling activation height per network: no shielded notes exist before it. */
export const MIN_BIRTHDAY: Record<Network, number> = { main: 419_200, test: 280_000 };

export type KeyCheck =
  | { ok: true; ufvk: string; network: Network }
  | { ok: false; error: Key; clear?: boolean };

/**
 * 11–25 short words: looks like a BIP-39 seed phrase, also when pasted with commas,
 * semicolons or numbering («1. abandon 2. ability», «1) abandon»). 11 catches a phrase with one word missing.
 */
export function looksLikeSeed(text: string): boolean {
  const words = text.trim().split(/[\s,;.]+/).filter((w) => w && !/^\d+[).:]?$/.test(w));
  return words.length >= 11 && words.length <= 25 && words.every((w) => /^[a-z]{3,8}$/i.test(w));
}

/** Drop quotes or backticks around a pasted key and a leading label such as «ufvk:». */
const unwrapKey = (k: string) => k.replace(/^["'`“”«»]+|["'`“”«»]+$/g, '').replace(/^[a-z_-]{2,16}:(?!\/)/i, '');

export function checkKey(raw: string): KeyCheck {
  const k = unwrapKey(raw.replace(/\s+/g, '')); // C10: trim spaces and line breaks, also inside a wrapped paste
  if (looksLikeSeed(raw)) return { ok: false, error: 'err.seed', clear: true };
  if (!k) return { ok: false, error: 'err.keyEmpty' };
  const lower = k.toLowerCase();
  if (/^(secret-extended-key|uspend|usk|xprv|tprv)/.test(lower)) return { ok: false, error: 'err.keySpend', clear: true };
  if (lower.startsWith('uivk')) return { ok: false, error: 'err.keyIvk' };
  if (lower.startsWith('zxview')) return { ok: false, error: 'err.keySapling' };
  let network: Network | null = null;
  if (lower.startsWith('uviewtest1')) network = 'test';
  else if (lower.startsWith('uview1')) network = 'main';
  if (!network) return { ok: false, error: 'err.keyFormat' };
  if (k.length < 100) return { ok: false, error: 'err.keyShort' };
  // WebZjs performs the full decoding. Reject obvious paste errors before loading it.
  const mixedCase = k !== lower && k !== k.toUpperCase();
  if (mixedCase || !/^uview(?:test)?1[qpzry9x8gf2tvdw0s3jn54khce6mua7l]+$/.test(lower)) {
    return { ok: false, error: 'err.keyChars' };
  }
  return { ok: true, ufvk: lower, network };
}

// ---------- block height estimates (no network: from known activation heights) ----------

/**
 * Anchors measured from lightwalletd on 2026-12-19 (tip height at that time) and the network
 * upgrade heights. Blossom halved the block interval from 150 s to 75 s, NU7 cut it to 25 s,
 * so one constant spacing would put old wallets months off and recent ones "in the future".
 */
const REF: Record<Network, { height: number; time: number; blossom: number; nu7: number }> = {
  main: { height: 3_692_608, time: Date.UTC(2026, 11, 19, 8, 10) / 1000, blossom: 653_600, nu7: 3_543_405 },
  // Testnet blocks are less regular, hence a wider margin.
  test: { height: 4_761_760, time: Date.UTC(2026, 11, 19, 8, 0) / 1000, blossom: 584_000, nu7: 4_465_026 },
};
const SECONDS_BEFORE_BLOSSOM = 150;
const SECONDS_BEFORE_NU7 = 75;
const SECONDS_AFTER_NU7 = 25;
const MARGIN: Record<Network, number> = { main: 20_000, test: 300_000 };

const nu7Time = (r: (typeof REF)[Network]) => r.time - (r.height - r.nu7) * SECONDS_AFTER_NU7;
const blossomTime = (r: (typeof REF)[Network]) => nu7Time(r) - (r.nu7 - r.blossom) * SECONDS_BEFORE_NU7;

export function estimateHeight(network: Network, unixSeconds: number): number {
  const r = REF[network];
  const t7 = nu7Time(r);
  const tb = blossomTime(r);
  if (unixSeconds >= t7) return Math.round(r.nu7 + (unixSeconds - t7) / SECONDS_AFTER_NU7);
  if (unixSeconds >= tb) return Math.round(r.nu7 - (t7 - unixSeconds) / SECONDS_BEFORE_NU7);
  return Math.round(r.blossom - (tb - unixSeconds) / SECONDS_BEFORE_BLOSSOM);
}

/** Rough date of a block, unix seconds. Only for hints, never for the books. */
export function estimateTime(network: Network, height: number): number {
  const r = REF[network];
  const t7 = nu7Time(r);
  if (height >= r.nu7) return t7 + (height - r.nu7) * SECONDS_AFTER_NU7;
  if (height >= r.blossom) return t7 - (r.nu7 - height) * SECONDS_BEFORE_NU7;
  return blossomTime(r) - (r.blossom - height) * SECONDS_BEFORE_BLOSSOM;
}

/** Highest birthday we accept: estimated tip plus a safety margin. */
export const maxBirthday = (network: Network, now = Date.now() / 1000): number =>
  estimateHeight(network, now) + MARGIN[network];

export type BirthdayCheck =
  | { ok: true; height: number }
  | { ok: false; error: Key; vars?: Record<string, string | number> };

/**
 * Digits, optionally grouped in threes by a space, thin or no-break space, «_», «,» or «.»
 * («2 800 000», «2,800,000»). Anything else («3600000.5», «1e6») is not a height.
 */
export function parseHeight(raw: string): number | null {
  const s = raw.trim();
  if (/^\d+$/.test(s)) return Number(s);
  const m = /^\d{1,3}([ \u00a0\u2009\u202f_,.])\d{3}(?:\1\d{3})*$/.exec(s);
  return m ? Number(s.replace(/\D/g, '')) : null;
}

export function checkBirthday(raw: string, network: Network, now = Date.now() / 1000): BirthdayCheck {
  if (!raw.trim()) return { ok: false, error: 'err.bdEmpty' };
  const height = parseHeight(raw);
  if (height == null || !Number.isSafeInteger(height)) return { ok: false, error: 'err.bdNumber' };
  const min = MIN_BIRTHDAY[network];
  if (height < min) return { ok: false, error: 'err.bdLow', vars: { min } };
  if (height > maxBirthday(network, now)) {
    return { ok: false, error: 'err.bdHigh', vars: { tip: estimateHeight(network, now) } };
  }
  return { ok: true, height };
}

// ---------- scan errors ----------

export type FailKind = 'network' | 'wasm' | 'isolation' | 'key' | 'birthday' | 'import' | 'generic';

/** A failed dynamic import or fetch of the WASM bundle: the network, not a missing build. */
const FETCH_FAIL = /failed to fetch|networkerror|network error|load failed|importing a module script failed|error loading dynamically imported module/;

/**
 * `cause`: the message of `e.cause` (chain wraps the import error); `online`: navigator.onLine.
 * A WASM download that failed on hotel Wi-Fi is `network` (Retry works), a missing build is `wasm`.
 */
export function classifyError(message: string, ctx: { cause?: string; online?: boolean } = {}): FailKind {
  const m = message.toLowerCase();
  const cause = (ctx.cause ?? '').toLowerCase();
  if (m.includes('cross-origin isolated') || m.includes('sharedarraybuffer')) return 'isolation';
  if (ctx.online === false) return 'network';
  // Checked first: the chain can answer "birthday above the tip" through gRPC, which is not a network fault.
  if (/birthday height .*above|above the current chain|birthday.*(too high|in the future)/.test(m)) return 'birthday';
  if (m.includes('wasm is not installed') || m.includes('public/webzjs')) return FETCH_FAIL.test(cause) ? 'network' : 'wasm';
  if (/failed to fetch|networkerror|network error|load failed|timeout|timed out|unavailable|grpc|status code 5\d\d|\b50[234]\b/.test(m)) return 'network';
  if (/ufvk|viewing key|invalid key|bech32|network mismatch|wrong network|hrp/.test(m)) return 'key';
  return 'generic';
}

/** E4: technical details must never show a key, address or long hex blob. */
export function scrub(message: string): string {
  return message
    .replace(/\b(uviewtest|uview|uivktest|uivk|zxviews|zxview|secret-extended-key|u1|utest1|zs|t1|t3|tm)[0-9a-z]{20,}\b/gi, '[hidden]')
    .replace(/\b[0-9a-f]{32,}\b/gi, '[hidden]')
    .slice(0, 400);
}
