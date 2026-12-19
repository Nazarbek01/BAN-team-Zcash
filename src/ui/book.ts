/**
 * The books as the screen shows them ("Сальдо" design), in integer units:
 * zatoshi for ZEC, hundredths for fiat. `k` is the chosen currency (PricedRow.*Fiat), `u` is USD.
 * Pure: no DOM, unit-tested in book.test.ts.
 *
 * Rules (each visible total equals the sum of its visible column):
 * - Confirmed income and expense rows count with their signed amount.
 * - Every fee this wallet paid is its own signed posting (fee group), also for internal transfers.
 * - Internal transfers show the moved amount, but it is outside the totals.
 * - Pending rows are listed separately and are outside the totals, like in the tax summary:
 *   a pending transaction can still expire.
 * - A missing rate shows as a dash and adds nothing; the count is reported next to the totals.
 */
import type { PricedRow } from '../ledger/report';
import type { RawTx } from '../types';
import type { Lang } from './i18n';

export interface Money { z: bigint; k: bigint | null; u: bigint | null }
export interface Sum { z: bigint; k: bigint; u: bigint }
export type Group = 'in' | 'out' | 'fee';

export interface BookLine {
  row: PricedRow;
  /** in / out: counted. null: internal transfer, shown but outside the totals. */
  grp: 'in' | 'out' | null;
  /** Signed for in/out; for internal the moved amount, unsigned. */
  v: Money;
  /** The fee as a signed (negative) posting, null when this wallet paid none. */
  fee: Money | null;
  /** Sent by us, but the chain did not say what the fee was. */
  feeUnknown: boolean;
  /** Compact-block data only: memo, fee and outgoing amounts may be missing. */
  partial: boolean;
}

/** How many postings of a total have a known / unknown fiat value, per currency. */
export interface Cover {
  known: number; missing: number;
  /** Signed ZEC of the postings with a known rate: the sign of a fiat total that rounds to 0,00 (AS2-01). */
  z: bigint;
}
export type Coverage = Record<'k' | 'u', Cover>;

export interface Book {
  lines: BookLine[];
  pending: BookLine[];
  totals: Record<Group, Sum>;
  net: Sum;
  /** Postings whose chosen-currency or USD value is unknown (they add nothing to that currency's total). */
  missingK: number;
  missingU: number;
  /** Distinct transactions with at least one posting of unknown chosen-currency or USD value. */
  missingRowsK: number;
  missingRowsU: number;
  /** Fiat coverage per total: known === 0 && missing > 0 means the total is unknown, not zero. */
  cover: Record<Group | 'net', Coverage>;
  /** Incomplete (compact-only) rows inside each total. */
  partialIn: Record<Group | 'net', number>;
  counts: {
    inTotals: number; internal: number; pending: number; partial: number; feeUnknown: number;
    /** Expired transactions in the input: never in the books. */
    expired: number;
  };
}

const zat = (zec: number) => BigInt(Math.round(zec * 1e8));
const minor = (x: number | null) => (x == null ? null : BigInt(Math.round(x * 100)));
const empty = (): Sum => ({ z: 0n, k: 0n, u: 0n });

function line(row: PricedRow, raw: RawTx | undefined): BookLine {
  const feeZat = zat(row.feeZec);
  const fee = feeZat > 0n
    ? { z: -feeZat, k: neg(minor(row.feeFiat)), u: neg(minor(row.feeUsd)) }
    : null;
  const partial = row.complete !== true;
  const feeUnknown = row.missingFee;
  if (row.category === 'transfer') {
    const moved = raw ? BigInt(raw.amountZat) : 0n;
    return { row, grp: null, v: { z: moved, k: null, u: null }, fee, feeUnknown, partial };
  }
  return {
    row, grp: row.category === 'income' ? 'in' : 'out',
    v: { z: zat(row.amountZec), k: minor(row.amountFiat), u: minor(row.amountUsd) },
    fee, feeUnknown, partial,
  };
}

const neg = (x: bigint | null) => (x == null ? null : -x);

export function buildBook(rows: PricedRow[], txs: RawTx[]): Book {
  const byId = new Map(txs.map((x) => [x.txid, x]));
  const totals: Record<Group, Sum> = { in: empty(), out: empty(), fee: empty() };
  const lines: BookLine[] = [];
  const pending: BookLine[] = [];
  let missingK = 0;
  let missingU = 0;
  const rowsK = new Set<string>();
  const rowsU = new Set<string>();
  const cov = (): Coverage => ({ k: { known: 0, missing: 0, z: 0n }, u: { known: 0, missing: 0, z: 0n } });
  const cover: Record<Group | 'net', Coverage> = { in: cov(), out: cov(), fee: cov(), net: cov() };
  const partialIn: Record<Group | 'net', number> = { in: 0, out: 0, fee: 0, net: 0 };
  const post = (g: Group, m: Money, txid: string) => {
    totals[g].z += m.z;
    for (const c of ['k', 'u'] as const) {
      const v = m[c];
      if (v == null) {
        cover[g][c].missing++;
        cover.net[c].missing++;
        (c === 'k' ? rowsK : rowsU).add(txid);
      } else {
        totals[g][c] += v;
        cover[g][c].known++;
        cover.net[c].known++;
        cover[g][c].z += m.z;
        cover.net[c].z += m.z;
      }
    }
    if (m.k == null) missingK++;
    if (m.u == null) missingU++;
  };
  for (const row of rows) {
    const l = line(row, byId.get(row.txid));
    if (row.status === 'pending') { pending.push(l); continue; }
    lines.push(l);
    const counted = !!l.grp && l.v.z !== 0n;
    if (counted) post(l.grp!, l.v, row.txid);
    if (l.fee) post('fee', l.fee, row.txid);
    if (l.partial && (counted || l.fee)) {
      if (counted) partialIn[l.grp!]++;
      if (l.fee) partialIn.fee++;
      partialIn.net++;
    }
  }
  const net: Sum = {
    z: totals.in.z + totals.out.z + totals.fee.z,
    k: totals.in.k + totals.out.k + totals.fee.k,
    u: totals.in.u + totals.out.u + totals.fee.u,
  };
  return {
    lines, pending, totals, net, missingK, missingU,
    missingRowsK: rowsK.size, missingRowsU: rowsU.size, cover, partialIn,
    counts: {
      inTotals: lines.filter((l) => l.grp).length,
      internal: lines.filter((l) => !l.grp).length,
      pending: pending.length,
      partial: lines.filter((l) => l.partial).length + pending.filter((l) => l.partial).length,
      feeUnknown: lines.filter((l) => l.feeUnknown).length,
      expired: txs.filter((x) => x.status === 'expired').length,
    },
  };
}

// ---------- number typesetting (locale-aware, integer based) ----------

export const THIN = '\u2009';
export const NBSP = '\u00a0';
export const MINUS = '\u2212';

interface Sep { group: string; dec: string }
const SEP: Record<Lang, Sep> = {
  ru: { group: THIN, dec: ',' },
  en: { group: ',', dec: '.' },
};

/** always: "+1" / "−1"; neg: only "−"; none: no sign. Zero never gets a sign. */
export type SignMode = 'always' | 'neg' | 'none';

const groupInt = (s: string, g: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, g);
function signOf(v: bigint, mode: SignMode) {
  if (mode === 'none' || v === 0n) return '';
  if (v < 0n) return MINUS;
  return mode === 'always' ? '+' : '';
}

/** ZEC with 8 decimals, split so the trailing zeros can be dimmed: "+2,5" + "0000000". */
export function zecParts(z: bigint, lang: Lang, mode: SignMode = 'always'): { head: string; tail: string } {
  const { group, dec } = SEP[lang];
  const a = z < 0n ? -z : z;
  const ip = (a / 100_000_000n).toString();
  const fp = (a % 100_000_000n).toString().padStart(8, '0');
  const keep = fp.replace(/0+$/, '') || '0';
  return { head: signOf(z, mode) + groupInt(ip, group) + dec + keep, tail: fp.slice(keep.length) };
}

export const zecText = (z: bigint, lang: Lang, mode: SignMode = 'always') => {
  const p = zecParts(z, lang, mode);
  return p.head + p.tail;
};

/** Hundredths as "−366 582,30" (ru) or "−366,582.30" (en). */
export function minorText(c: bigint, lang: Lang, mode: SignMode = 'always'): string {
  const { group, dec } = SEP[lang];
  const a = c < 0n ? -c : c;
  return signOf(c, mode) + groupInt((a / 100n).toString(), group) + dec + (a % 100n).toString().padStart(2, '0');
}

/** A price as "305,80" with at most 2 decimals (rates are display only). */
export const priceText = (p: number, lang: Lang) => minorText(BigInt(Math.round(p * 100)), lang, 'none');

/** UTC day "2026-10-20" as "20.10.2026" (ru) or "2026-10-20" (en): short, sortable, fits the phone column. */
export function dayText(iso: string, lang: Lang): string {
  if (!iso) return '';
  if (lang === 'en') return iso;
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

/** No fiat value for any posting of this total: show «—», never a made-up 0,00. */
export const fiatUnknown = (c: Cover) => c.known === 0 && c.missing > 0;

// ---------- memo hygiene (untrusted text, still rendered with textContent only) ----------

/**
 * C0/C1 controls, bidi overrides and isolates. They can reverse a memo on screen
 * ("exe.txt" spoofing) or show as tofu. Replaced by a visible code, never dropped silently.
 */
const MEMO_CTRL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
export const cleanMemo = (memo: string): string =>
  // Windows (CRLF) and old Mac (CR) line breaks are plain line breaks, not control codes (QD2-01).
  memo.replace(/\r\n?/g, '\n').replace(MEMO_CTRL, (c) => `[U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}]`);

/** Cut to at most n code points (never inside a surrogate pair) and add «…» when cut. */
export function truncateMemo(memo: string, n = 60): { text: string; cut: boolean } {
  const cps = [...memo];
  return cps.length <= n ? { text: memo, cut: false } : { text: `${cps.slice(0, n).join('')}…`, cut: true };
}

/** Parse a typeset figure back to integer units (used by the reconciliation check and tests). */
export function parseFigure(text: string): bigint {
  const s = text.replace(/[\s\u2009\u00a0,.+]|ZEC|[A-Z]{3}|₸|€|£|₽|\$/g, '').replace(MINUS, '-');
  return BigInt(s || '0');
}
