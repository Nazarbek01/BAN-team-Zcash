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

/**
 * Anchors measured from lightwalletd on 2026-12-19 (tip height at that time) and the NU7
 * activation heights. NU7 cut the block interval from 75 s to 25 s, so one constant
 * spacing would put recent wallets "in the future".
 */
const REF: Record<Network, { height: number; time: number; nu7: number }> = {
  main: { height: 3_692_608, time: Date.UTC(2026, 11, 19, 8, 10) / 1000, nu7: 3_543_405 },
  // Testnet blocks are less regular, hence a wider margin.
  test: { height: 4_761_760, time: Date.UTC(2026, 11, 19, 8, 0) / 1000, nu7: 4_465_026 },
};
const SECONDS_BEFORE_NU7 = 75;
const SECONDS_AFTER_NU7 = 25;
const MARGIN: Record<Network, number> = { main: 20_000, test: 300_000 };

const nu7Time = (r: (typeof REF)[Network]) => r.time - (r.height - r.nu7) * SECONDS_AFTER_NU7;

export function estimateHeight(network: Network, unixSeconds: number): number {
  const r = REF[network];
  const t7 = nu7Time(r);
  return Math.round(unixSeconds >= t7
    ? r.nu7 + (unixSeconds - t7) / SECONDS_AFTER_NU7
    : r.nu7 - (t7 - unixSeconds) / SECONDS_BEFORE_NU7);
}

/** Rough date of a block, unix seconds. Only for hints, never for the books. */
export function estimateTime(network: Network, height: number): number {
  const r = REF[network];
  const t7 = nu7Time(r);
  return height >= r.nu7
    ? t7 + (height - r.nu7) * SECONDS_AFTER_NU7
    : t7 - (r.nu7 - height) * SECONDS_BEFORE_NU7;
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

export type FailKind = 'network' | 'wasm' | 'isolation' | 'key' | 'birthday' | 'import' | 'generic';

export function classifyError(message: string): FailKind {
  const m = message.toLowerCase();
  if (m.includes('cross-origin isolated') || m.includes('sharedarraybuffer')) return 'isolation';
  // Checked first: the chain can answer "birthday above the tip" through gRPC, which is not a network fault.
  if (/birthday height .*above|above the current chain|birthday.*(too high|in the future)/.test(m)) return 'birthday';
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
