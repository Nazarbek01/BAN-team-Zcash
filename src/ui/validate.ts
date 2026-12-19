/**
 * Pure checks for the key form, plus error classification and scrubbing.
 * No DOM, no network: unit-tested in validate.test.ts.
 */
import type { Network } from '../types';
import type { Key } from './i18n';

/** Sapling activation height on mainnet: no shielded notes exist before it. */
export const MIN_BIRTHDAY = 419_200;

export type KeyCheck =
  | { ok: true; ufvk: string; network: Network }
  | { ok: false; error: Key; clear?: boolean };

/** 12–24 lowercase words separated by spaces: looks like a BIP-39 seed phrase. */
export function looksLikeSeed(text: string): boolean {
  const words = text.trim().split(/\s+/);
  return words.length >= 12 && words.length <= 24 && words.every((w) => /^[a-z]{3,8}$/i.test(w));
}

export function checkKey(raw: string): KeyCheck {
  const k = raw.replace(/\s+/g, ''); // C10: trim spaces and line breaks, also inside a wrapped paste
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

/** Mainnet NU6 activation: block 2 726 400 on 2024-11-23. Blocks every 75 s since Blossom. */
const REF: Record<Network, { height: number; time: number }> = {
  main: { height: 2_726_400, time: Date.UTC(2024, 10, 23) / 1000 },
  // Testnet NU6 activation (approximate date; testnet is less regular, hence a wider margin).
  test: { height: 2_976_000, time: Date.UTC(2024, 7, 28) / 1000 },
};
const BLOCK_SECONDS = 75;
const MARGIN: Record<Network, number> = { main: 20_000, test: 300_000 };

export function estimateHeight(network: Network, unixSeconds: number): number {
  const r = REF[network];
  return Math.round(r.height + (unixSeconds - r.time) / BLOCK_SECONDS);
}

/** Rough date of a block, unix seconds. Only for hints, never for the books. */
export function estimateTime(network: Network, height: number): number {
  const r = REF[network];
  return r.time + (height - r.height) * BLOCK_SECONDS;
}

/** Highest birthday we accept: estimated tip plus a safety margin. */
export const maxBirthday = (network: Network, now = Date.now() / 1000): number =>
  estimateHeight(network, now) + MARGIN[network];

export type BirthdayCheck =
  | { ok: true; height: number }
  | { ok: false; error: Key; vars?: Record<string, string | number> };

export function checkBirthday(raw: string, network: Network, now = Date.now() / 1000): BirthdayCheck {
  const s = raw.replace(/[\s_.,]/g, '');
  if (!s) return { ok: false, error: 'err.bdEmpty' };
  if (!/^\d+$/.test(s)) return { ok: false, error: 'err.bdNumber' };
  const height = Number(s);
  if (height < MIN_BIRTHDAY) return { ok: false, error: 'err.bdLow' };
  if (height > maxBirthday(network, now)) {
    return { ok: false, error: 'err.bdHigh', vars: { tip: estimateHeight(network, now) } };
  }
  return { ok: true, height };
}

// ---------- scan errors ----------

export type FailKind = 'network' | 'wasm' | 'isolation' | 'key' | 'import' | 'generic';

export function classifyError(message: string): FailKind {
  const m = message.toLowerCase();
  if (m.includes('cross-origin isolated') || m.includes('sharedarraybuffer')) return 'isolation';
  if (m.includes('wasm is not installed') || m.includes('public/webzjs')) return 'wasm';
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
