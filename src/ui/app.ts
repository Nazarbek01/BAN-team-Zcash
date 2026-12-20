import { getScanner, LIGHTWALLETD_URL } from '../chain';
import { ImportScanner, TransactionError } from '../chain/import';
import { SAMPLE_PRICES, SAMPLE_TXS } from '../chain/mock';
import { ledgerSheet, toCsv } from '../ledger/csv';
import { toXlsx } from '../ledger/xlsx';
import { CURRENCIES, FIAT, fetchDailyPrices, fetchFxRates, withFx, type DailyPrices } from '../ledger/prices';
import { buildReport, defaultCategory, utcDate, type PricedReport, type PricedRow } from '../ledger/report';
import type { Grouping } from '../ledger/tax';
import type {
  Category, Currency, Network, PriceTable, RawTx, ScanProgress, Scanner,
} from '../types';
import { birthdayHelp } from './birthday-help';
import { currencyMenu } from './currency-menu';
import { getCurrency, setCurrency } from './currency';
import {
  buildBook, cleanMemo, dayText, fiatUnknown, minorText, NBSP, priceText, truncateMemo, zecParts, zecText,
  type Book, type BookLine, type Cover, type Group, type Money, type SignMode, type Sum,
} from './book';
import { download, h, icon } from './dom';
import {
  fmtDate, fmtInt, getLang, LANG_LABEL, LANG_NAME, LANGS, locale, plural, setLang, t,
  type Key, type Lang,
} from './i18n';
import { taxStatement } from './tax';
import {
  checkBirthday, checkKey, classifyError, estimateTime, looksLikeSeed, scrub,
  type FailKind,
} from './validate';

const REPO_URL = 'https://github.com/Nazarbek01/BAN-team-Zcash';
/** Set just before the reload that stops a cancelled scan, so the next page load can say so. */
const CANCEL_FLAG = 'zl-scan-cancelled';
const COMMIT: string | undefined = import.meta.env.VITE_COMMIT_REF;

type Source = 'sample' | 'webzjs' | 'import';
type View = 'form' | 'results';

interface Data {
  txs: RawTx[];
  prices: DailyPrices;
  network: Network;
  source: Source;
  fileName?: string;
  birthdayHeight?: number;
  /** The rates file could not be loaded (network or server): fiat is unknown, not zero. */
  pricesFailed: boolean;
  /** Re-categorisations, in memory only: they contain txids, so never in localStorage. */
  overrides: Record<string, Category>;
}

interface Failure {
  kind: FailKind; detail: string; keyErased: boolean; source: Source;
  stage?: ScanProgress['stage']; lastStep?: string; network: Network; fileName?: string;
  invalidRow?: TransactionError; tooBigMb?: number;
  /** The WASM scanner itself did not load: nothing reached the block server (I18-2-06, QF2-01). */
  wasmLoad?: boolean;
}
interface FieldError { key: Key; vars?: Record<string, string | number> }

const CATEGORY_KEY: Record<Category, Key> = { income: 'income', expense: 'expense', transfer: 'transfer.short' };
const POOL_NAME: Record<RawTx['pool'], string | Key> = {
  orchard: 'Orchard', sapling: 'Sapling', transparent: 'pool.transparent', ironwood: 'Ironwood',
  mixed: 'pool.mixed', unknown: 'pool.unknown',
};
const poolName = (p: RawTx['pool']) => { const n = POOL_NAME[p]; return n.includes('.') ? t(n as Key) : n; };

/** WebKit/Blink mask a text field with dots without making it a password (no "save password" prompt). */
const CAN_MASK = typeof CSS !== 'undefined' && CSS.supports('-webkit-text-security', 'disc');
const mq = (q: string) => (typeof matchMedia !== 'undefined' ? matchMedia(q) : null);
const PHONE = mq('(max-width: 760px)');
/** Below 1280 px the desk summary breaks into two lines: the three terms, then “= Total”. */
const NARROW = mq('(max-width: 1279px)');
const isPhone = () => !!PHONE?.matches;
const isNarrow = () => !!NARROW?.matches;

/** Rows painted at once; the rest come with “Show more” (a 5 000-row DOM froze the tab). */
const PAGE = 200;
/** Larger JSON files are refused before parsing. */
const MAX_FILE_MB = 20;
/** Before 2016 there was no Zcash: a year like 0002 means the user is still typing. */
const MIN_YEAR = 2016;
const ZCASH_LAUNCH = '2016-10-28';

// ---------- sample rates: fully offline and stable (no fetch, never a fallback guess) ----------
/** USD/KZT of the National Bank of Kazakhstan on the sample days (from public/prices/zec-daily.json). */
const SAMPLE_USD_KZT: Record<string, number> = {
  '2026-10-03': 445.67, '2026-10-14': 448.45, '2026-10-20': 452.59, '2026-10-28': 455.63,
  '2026-11-09': 447.14, '2026-11-18': 443.96, '2026-12-01': 456.94, '2026-12-12': 469.12,
};
/** USD → other currencies on the sample days (from public/prices/fx-daily.json, Frankfurter). */
const SAMPLE_USD_FX: Record<string, Partial<Record<Currency, number>>> = {
  '2026-10-03': { EUR: 0.88669, GBP: 0.75582, RUB: 83.58, UAH: 44.935, TRY: 49.088, INR: 96.18, BRL: 5.2134, CNY: 6.7019, JPY: 157.86 },
  '2026-10-14': { EUR: 0.89334, GBP: 0.7546, RUB: 83.88, UAH: 45.04, TRY: 49.375, INR: 95.13, BRL: 5.0215, CNY: 6.6889, JPY: 158.44 },
  '2026-10-20': { EUR: 0.89083, GBP: 0.74971, RUB: 82.83, UAH: 45.046, TRY: 49.558, INR: 94.85, BRL: 5.0369, CNY: 6.676, JPY: 158.27 },
  '2026-10-28': { EUR: 0.89716, GBP: 0.75154, RUB: 80.58, UAH: 45.6, TRY: 49.814, INR: 95.1, BRL: 5.352, CNY: 6.6642, JPY: 157.94 },
  '2026-11-09': { EUR: 0.89424, GBP: 0.74589, RUB: 82.03, UAH: 45.399, TRY: 50.151, INR: 93.91, BRL: 5.5068, CNY: 6.6674, JPY: 158.2 },
  '2026-11-18': { EUR: 0.90991, GBP: 0.75828, RUB: 82.28, UAH: 45.294, TRY: 50.424, INR: 93.33, BRL: 5.7952, CNY: 6.6624, JPY: 159.4 },
  '2026-12-01': { EUR: 0.91718, GBP: 0.76532, RUB: 82.52, UAH: 45.117, TRY: 50.82, INR: 92.25, BRL: 5.5641, CNY: 6.6521, JPY: 159.84 },
  '2026-12-12': { EUR: 0.92466, GBP: 0.77127, RUB: 82.58, UAH: 45.244, TRY: 51.171, INR: 92.46, BRL: 5.736, CNY: 6.6757, JPY: 161.35 },
};
/** Sample mode: illustrative ZEC/USD from mock.ts × the real USD/X rate of that day. */
function samplePrices(): DailyPrices {
  const usd: PriceTable = { ...SAMPLE_PRICES };
  const kzt: PriceTable = {};
  const fx: Partial<Record<Currency, PriceTable>> = {};
  for (const [day, price] of Object.entries(usd)) {
    const k = SAMPLE_USD_KZT[day];
    if (k) kzt[day] = Math.round(price * k * 10_000) / 10_000;
    for (const [code, rate] of Object.entries(SAMPLE_USD_FX[day] ?? {}) as [Currency, number][]) (fx[code] ??= {})[day] = rate;
  }
  const base: DailyPrices = Object.assign(usd, { [FIAT]: { USD: { ...SAMPLE_PRICES }, KZT: kzt } });
  return withFx(base, fx);
}
const SAMPLE_RATES = samplePrices();

// ---------- the hero example: one payment of the sample wallet, typeset as two true column sums ----------
// The sample wallet paid its first expense from the first note it received; what came back is change.
const HERO_TX = SAMPLE_TXS.find((x) => x.kind === 'sent' && x.status === 'confirmed')!;
const HERO_NOTE = SAMPLE_TXS.find((x) => x.kind === 'received' && (x.height ?? 0) < (HERO_TX.height ?? 0))!;
const HERO = {
  txid: HERO_TX.txid,
  spent: BigInt(HERO_NOTE.amountZat),
  fee: BigInt(HERO_TX.feeZat ?? 0),
  expense: BigInt(HERO_TX.amountZat),
  noteDate: utcDate(HERO_NOTE.timestamp!),
  date: utcDate(HERO_TX.timestamp!),
};
const HERO_CHANGE = HERO.spent - HERO.expense - HERO.fee;
const HERO_OUT = HERO.expense + HERO.fee;

const lang = (): Lang => getLang();
/**
 * Fiat columns: `k` is the chosen currency (USD by default, saved in this browser), `u` is USD.
 * USD is shown as a second column only when another currency is chosen (main's currency model).
 */
const cur = (): Currency => getCurrency();
const fiatOrder = (): ('k' | 'u')[] => (cur() === 'USD' ? ['k'] : ['k', 'u']);
/** Fiat columns of a painted report: none on testnet (TAZ has no price, so a column of dashes says nothing). */
const reportFiat = (): ('k' | 'u')[] => (coin === 'TAZ' ? [] : fiatOrder());
/** Testnet coins are TAZ, not ZEC (they have no market price). Set per painted report. */
let coin: 'ZEC' | 'TAZ' = 'ZEC';
const unit = (c: 'z' | 'k' | 'u') => (c === 'z' ? coin : c === 'k' ? currencySymbol(cur()) : '$');
const noRateText = (c: 'k' | 'u') => (c === 'k' ? t('row.noRateK', { cur: cur() }) : t('row.noRateU'));

/** "$", "€", "₸", "R$"… (narrow symbol, so it fits next to a figure). */
function currencySymbol(code: Currency): string {
  try {
    const part = new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0).find((p) => p.type === 'currency');
    return part?.value ?? code;
  } catch {
    return code;
  }
}
/** "Euro" / "Euro" (localised) in the page language, falling back to the bare code. */
function currencyTitle(code: Currency): string {
  try {
    const name = new Intl.DisplayNames([getLang() === 'en' ? 'en' : 'ru'], { type: 'currency' }).of(code);
    return name && name !== code ? name[0].toUpperCase() + name.slice(1) : code;
  } catch {
    return code;
  }
}
/** "305.80 $ and 271.22 €": the rate of one ZEC on that day, in the columns shown. */
function rateText(r: PricedRow, L: Lang): string {
  return fiatOrder().map((c) => {
    const p = c === 'k' ? r.priceFiat : r.priceUsd;
    return p != null ? `${priceText(p, L)}${NBSP}${unit(c)}` : '—';
  }).join(t('word.and'));
}

/** ZEC figure with dimmed trailing zeros (kept at AA contrast in CSS). */
function zecNode(z: bigint, mode: SignMode = 'always'): HTMLElement {
  const p = zecParts(z, lang(), mode);
  return h('span', { class: 'n nw' }, p.head, p.tail ? h('span', { class: 'dim' }, p.tail) : null);
}
const minorNode = (c: bigint, mode: SignMode = 'always') => h('span', { class: 'n nw' }, minorText(c, lang(), mode));
/** A dash for an unknown value: hidden from screen readers, which hear the reason instead (M-41). */
const dashNode = (sr: string) => h('span', { class: 'na' }, h('span', { 'aria-hidden': 'true' }, '—'), h('span', { class: 'sr' }, sr));
/** Tenge or dollars; a non-zero ZEC amount that rounds to 0,00 shows «<0,01», not a fake zero (M-55). */
function fiatNode(c: bigint, z: bigint, mode: SignMode = 'always'): HTMLElement {
  if (c === 0n && z !== 0n) {
    const tiny = minorText(1n, lang(), 'none');
    return h('span', { class: 'n nw tiny' }, `${z < 0n && mode !== 'none' ? '−' : ''}<${tiny}`);
  }
  return minorNode(c, mode);
}
const elapsedText = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const hostOf = (n: Network) => new URL(LIGHTWALLETD_URL[n]).host;
const zatOf = (zec: number) => BigInt(Math.round(zec * 1e8));
/** ZEC/USD and ZEC/KZT snapshot plus USD/X rates, all same-origin static files (no wallet data sent). */
async function loadPrices(): Promise<DailyPrices> {
  const [usdKzt, fx] = await Promise.all([fetchDailyPrices(), fetchFxRates()]);
  return withFx(usdKzt, fx);
}
const noPrices = (p: DailyPrices) => !Object.keys(p).length && !Object.keys(p[FIAT]?.KZT ?? {}).length;
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

/** Where the chain module throws a wrapped import error, its message is in e.cause. */
const causeOf = (e: unknown): string => {
  const c = e instanceof Error ? (e as Error & { cause?: unknown }).cause : undefined;
  return c instanceof Error ? c.message : c ? String(c) : '';
};

/**
 * The WASM import failed: a missing build (404, or the SPA fallback page) is `wasm`,
 * anything else is the network. Same-origin probe, nothing about the wallet is sent.
 */
async function wasmMissing(): Promise<boolean> {
  try {
    const r = await fetch('/webzjs/webzjs_wallet.js', { method: 'HEAD', cache: 'no-store', credentials: 'omit' });
    return !r.ok || !/javascript/.test(r.headers.get('content-type') ?? '');
  } catch {
    return false;
  }
}

export function mountApp(root: HTMLElement) {
  // ---------- state ----------
  let view: View = 'form';
  let data: Data | null = null;
  let failure: Failure | null = null;
  let busy: { stage: ScanProgress['stage']; detail: string; start: number; source: Source; network: Network; height: number } | null = null;
  let busyTimer = 0;
  let runId = 0;
  let lastSource: Source = 'webzjs';
  let keyVisible = false;
  let keyErasedAfterScan = false;
  const filter = { from: '', to: '' };
  let grouping: Grouping = 'month';
  let calcOpen = true;
  let howOpen = false;
  let ufvkWhatOpen = false;
  let taxOpen = false;
  let periodOpen = false;
  /** Journal rows painted so far (PAGE at a time); reset on new data or a new period. */
  let shown = PAGE;
  let dataVersion = 0;
  let ovVersion = 0;
  let csvAt = 0;
  let xlsxAt = 0;
  const errors: { key?: FieldError; bd?: FieldError } = {};

  // ---------- persistent form controls (keep their values across re-renders) ----------
  const keyInput = h('input', {
    id: 'ufvk', name: 'zl-viewing-key', type: CAN_MASK ? 'text' : 'password',
    class: CAN_MASK ? 'masked' : '',
    autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
    'data-1p-ignore': 'true', 'data-lpignore': 'true', 'data-form-type': 'other',
    'aria-describedby': 'ufvk-hint ufvk-error',
  });
  const bdInput = h('input', {
    id: 'birthday', name: 'zl-birthday', type: 'text', inputmode: 'numeric', autocomplete: 'off',
    'aria-describedby': 'birthday-hint birthday-est birthday-error',
  });
  // Mounted once, outside the re-rendered root: the live region must not be re-inserted (M-20).
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', tabindex: '-1', 'aria-hidden': 'true' });
  const toast = h('p', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  /** Polite announcements of list changes (“Rows: n”, more rows shown). */
  const live = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  root.after(toast, live, fileInput);
  let toastTimer = 0;

  // ---------- results: the period control is built once, so typing a date never loses focus ----------
  // A11-2-03: Zcash launched on 2016-10-28; nothing can be dated after today.
  const fFrom = h('input', { id: 'f-from', type: 'date', min: ZCASH_LAUNCH });
  const fTo = h('input', { id: 'f-to', type: 'date', min: ZCASH_LAUNCH });
  const periodText = h('span', { class: 'p-text' });
  const periodToggle = h('button', { type: 'button', class: 'link', 'aria-expanded': 'false', 'aria-controls': 'period-fields' });
  const periodReset = h('button', { type: 'button', class: 'link', hidden: true });
  const periodFields = h('fieldset', { class: 'period', id: 'period-fields', hidden: true },
    h('legend', { class: 'sr' }),
    h('label', { for: 'f-from' }), h('div', { class: 'input date' }, fFrom),
    h('label', { for: 'f-to' }), h('div', { class: 'input date' }, fTo));
  // The currency picker is rebuilt only when the language changes, so picking keeps the focus on it.
  const curSlot = h('div', { class: 'cur-line' });
  let curBuilt = '';
  const toolsEl = h('div', { class: 'wrap tools' },
    h('div', { class: 'tools-row' },
      h('p', { class: 'period-line' }, h('span', { class: 'label p-lab' }), ' ', periodText, ' ', periodToggle, periodReset),
      curSlot),
    periodFields);

  // Elements rebuilt by render(); kept here so small updates do not need a full render.
  let keyErrorEl: HTMLElement | null = null;
  let bdErrorEl: HTMLElement | null = null;
  let bdEstEl: HTMLElement | null = null;
  let forgetBtn: HTMLButtonElement | null = null;
  let progressEl: HTMLElement | null = null;
  let phEl: HTMLElement | null = null;
  let preEl: HTMLElement | null = null;
  let bodyEl: HTMLElement | null = null;
  let heroCache: { lang: Lang; cur: Currency; el: HTMLElement } | null = null;

  // ---------- helpers ----------
  const keyPresent = () => keyInput.value.trim().length > 0;
  // Any testnet prefix (uviewtest1, uivktest1, zxviewtestsapling1…): the birthday is checked against the right chain.
  const keyNetwork = (): Network => (/^[a-z:_-]*test[a-z_-]*1/.test(keyInput.value.replace(/\s+/g, '').toLowerCase().replace(/^["'`“”«»]+/, '')) ? 'test' : 'main');
  const hasOverrides = () => !!data && Object.keys(data.overrides).length > 0;

  function say(msg: string) {
    toast.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.textContent = ''; }, 4500);
  }
  function announce(msg: string) {
    live.textContent = '';
    requestAnimationFrame(() => { live.textContent = msg; });
  }

  function eraseKey() {
    keyInput.value = '';
    keyVisible = false;
    applyKeyMask();
    syncForget();
  }

  function applyKeyMask() {
    if (CAN_MASK) keyInput.classList.toggle('masked', !keyVisible);
    else keyInput.type = keyVisible ? 'text' : 'password';
  }

  function syncForget() {
    if (forgetBtn) forgetBtn.hidden = !keyPresent();
  }

  function showFieldError(field: 'key' | 'bd') {
    const el = field === 'key' ? keyErrorEl : bdErrorEl;
    const input = field === 'key' ? keyInput : bdInput;
    const err = errors[field];
    input.setAttribute('aria-invalid', err ? 'true' : 'false');
    input.closest('.input')?.classList.toggle('invalid', !!err);
    if (!el) return;
    el.hidden = !err;
    el.replaceChildren(...(err ? [icon('warn'), h('span', {}, `${t('err.prefix')} ${t(err.key, err.vars)}`)] : []));
  }

  function validateKey(): ReturnType<typeof checkKey> {
    const r = checkKey(keyInput.value);
    if (!r.ok && r.clear) eraseKey();
    errors.key = r.ok ? undefined : { key: r.error };
    showFieldError('key');
    return r;
  }

  function bdVars(vars?: Record<string, string | number>) {
    if (!vars) return undefined;
    const out: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(vars)) out[k] = typeof v === 'number' ? fmtInt(v) : v;
    return out;
  }

  function validateBirthday(network: Network): ReturnType<typeof checkBirthday> {
    const r = checkBirthday(bdInput.value, network);
    errors.bd = r.ok ? undefined : { key: r.error, vars: bdVars(r.vars) };
    showFieldError('bd');
    return r;
  }

  function updateEstimate() {
    if (!bdEstEl) return;
    // Same rules as the check on submit: never an estimate next to an error (M-34).
    const r = bdInput.value.trim() ? checkBirthday(bdInput.value, keyNetwork()) : null;
    const ts = r?.ok ? estimateTime(keyNetwork(), r.height) : 0;
    bdEstEl.hidden = !r?.ok || ts * 1000 > Date.now();
    if (!bdEstEl.hidden) bdEstEl.textContent = t('birthday.estimate', { date: fmtDate(utcDate(ts)) });
  }

  // ---------- events on persistent controls ----------
  keyInput.addEventListener('input', () => {
    if (looksLikeSeed(keyInput.value)) {
      // A seed is wiped at once and never copied into an error, a toast or a log (M-35).
      eraseKey();
      errors.key = { key: 'err.seed' };
      showFieldError('key');
      return;
    }
    if (errors.key) { errors.key = undefined; showFieldError('key'); }
    syncForget();
    updateEstimate();
  });
  keyInput.addEventListener('blur', () => { if (keyPresent()) validateKey(); });
  bdInput.addEventListener('input', () => {
    if (errors.bd) { errors.bd = undefined; showFieldError('bd'); }
    updateEstimate();
  });
  // Without a key the network is unknown: the height is checked on submit, not against mainnet here.
  bdInput.addEventListener('blur', () => { if (bdInput.value.trim() && keyPresent()) validateBirthday(keyNetwork()); });
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (f) void run('import', f);
  });
  // The ledger has a phone layout and the summary a two-line form below 1280 px.
  PHONE?.addEventListener('change', () => { if (view === 'results') paintReport(); });
  NARROW?.addEventListener('change', () => { if (view === 'results') paintReport(); });

  const onFilter = () => {
    for (const i of [fFrom, fTo]) {
      // A keyboard user types the year digit by digit: «0002» is not a period yet (M-15).
      if (i.value && Number(i.value.slice(0, 4)) < MIN_YEAR) return;
      // A fifth year digit («20267») is a typo in progress too.
      if (i.value && !/^\d{4}-/.test(i.value)) return;
    }
    if (filter.from === fFrom.value && filter.to === fTo.value) return;
    filter.from = fFrom.value;
    filter.to = fTo.value;
    shown = PAGE;
    paintReport();
    const n = current()?.book.lines.length ?? 0;
    announce(t('live.rows', { n: fmtInt(n) }));
  };
  fFrom.addEventListener('change', onFilter);
  fTo.addEventListener('change', onFilter);
  periodToggle.addEventListener('click', () => {
    periodOpen = !periodOpen;
    syncPeriod();
    if (periodOpen) fFrom.focus();
  });
  const resetPeriod = () => {
    fFrom.value = fTo.value = '';
    onFilter();
    periodOpen = true;
    syncPeriod();
    fFrom.focus();
  };
  periodReset.addEventListener('click', resetPeriod);

  window.addEventListener('popstate', () => {
    if (view === 'results' || failure) {
      if (hasOverrides() && !confirm(t('ovr.confirm'))) {
        history.pushState({ v: view }, '');
        return;
      }
      newScan(true);
    }
  });

  // ---------- actions ----------
  function submit() {
    if (busy) return;
    // Preserve the explanation when blur has already erased sensitive input.
    if (!keyPresent() && (errors.key?.key === 'err.keySpend' || errors.key?.key === 'err.seed')) {
      keyInput.focus();
      return;
    }
    const k = validateKey();
    // A seed or spending key was just wiped: the network is unknown, so do not judge the height against mainnet.
    const b = k.ok || keyPresent() ? validateBirthday(k.ok ? k.network : keyNetwork()) : null;
    if (!k.ok) { keyInput.focus(); return; }
    if (!b) return;
    if (!b.ok) { bdInput.focus(); return; }
    void run('webzjs');
  }

  function enterState() {
    // One history entry per result or failure, so Back returns to the form (M-38). No data in it.
    if (history.state?.v !== 'results') history.pushState({ v: 'results' }, '');
  }

  async function run(source: Source, file?: File) {
    if (busy) return; // B15: a double click never starts two scans
    toast.textContent = '';
    const id = ++runId;
    lastSource = source;
    failure = null;

    let scanner: Scanner;
    let ufvk = '';
    let birthdayHeight = 0;
    let network: Network = 'main';
    if (source === 'webzjs') {
      const k = checkKey(keyInput.value);
      const b = k.ok ? checkBirthday(bdInput.value, k.network) : null;
      if (!k.ok || !b?.ok) { submit(); return; }
      ufvk = k.ufvk;
      network = k.network;
      birthdayHeight = b.height;
      scanner = getScanner('webzjs');
    } else if (source === 'import') {
      if (!file) return;
      const mb = file.size / 1024 / 1024;
      if (mb > MAX_FILE_MB) {
        failure = { kind: 'import', detail: '', keyErased: false, source, network, fileName: file.name, tooBigMb: Math.round(mb * 10) / 10 };
        showFailure();
        return;
      }
      scanner = new ImportScanner(file);
    } else {
      scanner = getScanner('sample');
    }

    busy = { stage: 'init', detail: '', start: Date.now(), source, network, height: birthdayHeight };
    clearInterval(busyTimer);
    busyTimer = window.setInterval(paintCounters, 1000);
    if (view !== 'form') view = 'form';
    render();
    progressEl?.scrollIntoView({ block: 'nearest' });
    document.getElementById('progress-title')?.focus({ preventScroll: true });
    // Let the panel paint before a big file is parsed on the main thread.
    if (source === 'import') await nextFrame();
    const onProgress = (p: ScanProgress) => {
      if (id !== runId || !busy) return;
      // No percent: WebZjs sync() cannot report one. Localised stage on screen; the raw line only in the details.
      busy.stage = p.stage;
      busy.detail = p.message;
      paintProgress();
    };

    const stop = () => { busy = null; clearInterval(busyTimer); };
    try {
      const txs = await scanner.scan({ ufvk, birthdayHeight, network }, onProgress);
      ufvk = '';
      if (id !== runId) return; // cancelled meanwhile
      if (source === 'webzjs') { eraseKey(); keyErasedAfterScan = true; } else keyErasedAfterScan = false;

      let prices: DailyPrices = {};
      let pricesFailed = false;
      if (source === 'sample') {
        prices = SAMPLE_RATES;
        for (const tx of txs) tx.complete ??= true;
      } else if (network === 'test') {
        // TAZ has no market price: no fiat at all, said in a note next to the totals (M-10).
      } else if (txs.some((x) => x.timestamp != null)) {
        onProgress({ stage: 'reading', message: t('progress.prices') });
        prices = await loadPrices();
        pricesFailed = noPrices(prices);
      }
      if (id !== runId) return;
      data = { txs, prices, pricesFailed, network, source, fileName: file?.name, birthdayHeight, overrides: {} };
      dataVersion++;
      fFrom.value = fTo.value = '';
      filter.from = '';
      filter.to = '';
      periodOpen = false;
      shown = PAGE;
      calcOpen = true;
      stop();
      view = 'results';
      render();
      enterState();
      window.scrollTo(0, 0);
      requestAnimationFrame(() => document.getElementById('results-title')?.focus({ preventScroll: true }));
    } catch (e) {
      ufvk = '';
      if (id !== runId) return;
      const raw = e instanceof Error ? e.message : String(e);
      let kind: FailKind = source === 'import' ? 'import' : classifyError(raw, { cause: causeOf(e), online: navigator.onLine });
      if (kind === 'network' && /wasm is not installed/i.test(raw) && await wasmMissing()) kind = 'wasm';
      if (id !== runId) return;
      // Only our validator produces safe field-level details. A wallet error can echo a key.
      const detail = e instanceof TransactionError ? scrub(e.message) : '';
      const erased = source === 'webzjs';
      if (erased) eraseKey();
      const wasmLoad = source === 'webzjs' && busy?.stage === 'init'
        && (kind === 'wasm' || kind === 'isolation' || /wasm is not installed|webassembly|instantiate|\.wasm\b/i.test(raw));
      failure = {
        kind, detail, keyErased: erased, source, stage: busy?.stage, network, fileName: file?.name, wasmLoad,
        lastStep: busy?.detail ? scrub(busy.detail) : undefined,
        invalidRow: e instanceof TransactionError ? e : undefined,
      };
      stop();
      showFailure();
    }
  }

  function showFailure() {
    view = 'form';
    render();
    enterState();
    window.scrollTo(0, 0);
    requestAnimationFrame(() => document.getElementById('fail-title')?.focus({ preventScroll: true }));
  }

  function cancel() {
    runId++; // results of the running scan are ignored from now on
    busy = null;
    clearInterval(busyTimer);
    if (lastSource === 'webzjs') {
      // WebZjs sync() cannot be interrupted: it runs in WASM worker threads until it ends.
      // Reloading the page is the only way to stop those threads and their downloads (PR 17).
      // Nothing is lost: the key is erased on cancel anyway and nothing is cached.
      eraseKey();
      try { sessionStorage.setItem(CANCEL_FLAG, '1'); } catch { /* storage disabled: no message */ }
      location.reload();
      return;
    }
    render();
    say(t('progress.cancelledFile'));
    keyInput.focus();
  }

  function forget() {
    eraseKey();
    errors.key = undefined;
    if (data?.source === 'webzjs') { data = null; view = 'form'; }
    render();
    say(t('forget.done'));
    keyInput.focus();
  }

  /** fromHistory: Back was pressed, the entry is already gone. */
  function newScan(fromHistory = false) {
    if (busy) return;
    if (!fromHistory && hasOverrides() && !confirm(t('ovr.confirm'))) return;
    toast.textContent = '';
    errors.key = errors.bd = undefined;
    const leaving = view === 'results' || !!failure;
    data = null;
    view = 'form';
    failure = null;
    render();
    if (leaving && !fromHistory && history.state?.v === 'results') history.back();
    window.scrollTo(0, 0);
    keyInput.focus();
  }

  /** From a result (e.g. the testnet note): the sample, after the same check as “New scan”. */
  function openSample() {
    if (busy || (hasOverrides() && !confirm(t('ovr.confirm')))) return;
    void run('sample');
  }

  function editBirthday() {
    newScan();
    if (view !== 'form') return;
    bdInput.focus();
    bdInput.select();
  }

  function retry(f: Failure) {
    if (f.source === 'import') { fileInput.click(); return; }
    if (f.source === 'sample') { void run('sample'); return; }
    failure = null;
    render();
    if (keyPresent()) { submit(); return; }
    keyInput.focus();
    if (f.keyErased) say(t('fail.keyErased'));
  }

  // ---------- render ----------
  function render() {
    keyErrorEl = bdErrorEl = bdEstEl = null;
    forgetBtn = null;
    progressEl = phEl = preEl = bodyEl = null;
    let content: HTMLElement[];
    if (view === 'results' && data) content = data.txs.length ? resultsView(data) : [emptyState(data)];
    else if (failure && !busy) content = [failureState(failure)];
    else content = [homeView()];
    root.replaceChildren(
      header(),
      h('main', { id: 'main' }, ...content),
      footer(),
    );
  }

  function header() {
    const switcher = h('div', { class: 'lang', role: 'group', 'aria-label': t('lang.label') },
      ...LANGS.map((l: Lang) => h('button', {
        type: 'button', lang: l, 'aria-pressed': String(l === getLang()),
        // WCAG 2.5.3: the accessible name contains the visible text (“Russian (RU)” in its own language).
        'aria-label': `${LANG_NAME[l]} (${LANG_LABEL[l]})`,
        onclick: () => {
          if (l === getLang()) return;
          // Keep the place on the page and the focus on the switcher (M-20).
          const y = window.scrollY;
          toast.textContent = '';
          setLang(l);
          // PF2-01: a language switch repaints every painted row; start again from the first page.
          if (shown > PAGE) shown = PAGE;
          render();
          window.scrollTo(0, y);
          root.querySelector<HTMLButtonElement>(`.lang button[lang="${l}"]`)?.focus({ preventScroll: true });
        },
      }, LANG_LABEL[l])));
    const brand = h('a', { class: 'brand', href: '/', 'aria-label': t('brand.home') },
      // The logo lives only here (N5).
      h('img', { class: 'logo', src: '/logo.svg', alt: '', width: '28', height: '28' }),
      'Zcash Ledger');
    brand.addEventListener('click', (e) => {
      // Ctrl/Cmd/Shift/middle click open a new tab as usual (M-60).
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      newScan();
    });
    return h('header', { class: 'top' }, h('div', { class: 'wrap' }, brand, switcher));
  }

  function footer() {
    const sha = COMMIT?.slice(0, 7);
    return h('footer', { class: 'foot' },
      h('div', { class: 'wrap grid' },
        h('a', { href: REPO_URL, rel: 'noopener noreferrer' }, t('foot.code')),
        h('a', { href: `${REPO_URL}/blob/main/webzjs/ledger.patch`, rel: 'noopener noreferrer' }, t('foot.patch')),
        view === 'results' && data?.network === 'test' ? null : h('span', {}, t('foot.rates')),
        sha ? h('a', { href: `${REPO_URL}/commit/${COMMIT}`, rel: 'noopener noreferrer' }, t('foot.build', { sha }))
          : h('span', {}, t('foot.dev')),
      ),
    );
  }

  // ---------- home: headline, promise, form (or scan in place), who sees what, hero sum ----------
  function homeView(): HTMLElement {
    const page = h('div', { class: 'wrap home grid' },
      h('h1', { class: 'display hl', id: 'intro-title' }, t('home.title')),
      h('p', { class: 'promise' }, t('home.promise')),
      // C-06 A: the form sits directly under the headline, “Who sees what” below it.
      busy ? scanPanel() : keyForm(),
      whoSees(),
      hero(),
    );
    if (!busy) queueMicrotask(() => { showFieldError('key'); showFieldError('bd'); updateEstimate(); });
    return page;
  }

  function whoSees() {
    const node = (title: Key, small: Key, text: (Node | string)[], me = false) =>
      h('div', { class: `node${me ? ' me' : ''}` },
        h('div', { class: 'box' }, t(title), h('small', {}, small === 'privacy.server' ? 'lightwalletd' : t(small))),
        h('p', {}, ...text));
    const wire = (dir: 'r' | 'l') => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 40 12');
      svg.setAttribute('preserveAspectRatio', 'none');
      for (const d of dir === 'r' ? ['M0 6H36', 'M31 1L37 6L31 11'] : ['M4 6H40', 'M9 1L3 6L9 11']) {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', d);
        svg.append(p);
      }
      return h('div', { class: 'wire', 'aria-hidden': 'true' }, svg);
    };
    const b = (k: Key) => h('b', {}, t(k));
    return h('section', { class: 'who', 'aria-labelledby': 'h-who' },
      h('div', { class: 'kicker who-k' }, h('h2', { id: 'h-who' }, t('who.title')),
        h('a', { class: 'link', href: `${REPO_URL}#readme`, rel: 'noopener noreferrer' }, t('privacy.more'))),
      h('div', { class: 'dia' },
        node('who.server', 'privacy.server', [b('who.serverSees'), ` ${t('who.serverSeesText')} `, b('who.serverNot'), ` ${t('who.serverNotText')}`]),
        wire('r'),
        node('who.me', 'who.meSmall', [b('who.meLead'), ` ${t('who.meText')}`], true),
        wire('l'),
        node('who.rates', 'who.ratesSmall', [`${t('who.ratesText')} `, b('who.ratesLead')]),
      ),
    );
  }

  function keyForm() {
    keyErrorEl = h('p', { id: 'ufvk-error', class: 'field-error', role: 'alert', hidden: true });
    bdErrorEl = h('p', { id: 'birthday-error', class: 'field-error', role: 'alert', hidden: true });
    bdEstEl = h('p', { id: 'birthday-est', class: 'hint', hidden: true });
    keyInput.placeholder = t('key.placeholder');
    bdInput.placeholder = t('birthday.placeholder');
    keyInput.disabled = bdInput.disabled = false;

    const eyeLabel = () => t(keyVisible ? 'key.hide' : 'key.show');
    const eye = h('button', {
      type: 'button', class: 'reveal', 'aria-controls': 'ufvk', 'aria-pressed': String(keyVisible),
      'aria-label': t(keyVisible ? 'key.hideAria' : 'key.showAria'),
      onclick: () => {
        keyVisible = !keyVisible;
        applyKeyMask();
        eye.textContent = eyeLabel();
        eye.setAttribute('aria-pressed', String(keyVisible));
        eye.setAttribute('aria-label', t(keyVisible ? 'key.hideAria' : 'key.showAria'));
      },
    }, eyeLabel());
    applyKeyMask();

    // B6: the danger action sits by the key field, away from Scan.
    forgetBtn = h('button', { type: 'button', class: 'btn danger small-btn', onclick: forget, hidden: !keyPresent() }, t('forget.button'));

    // M-21: the UFVK explanation is a real disclosure (keyboard and touch), not a title tooltip.
    const what = h('p', { id: 'ufvk-what', class: 'hint what-ufvk', hidden: !ufvkWhatOpen }, t('key.whatText'));
    const abbr = h('button', {
      type: 'button', class: 'abbr', 'aria-expanded': String(ufvkWhatOpen), 'aria-controls': 'ufvk-what',
      'aria-label': t('key.what'),
    }, 'UFVK');
    const setWhat = (open: boolean) => {
      ufvkWhatOpen = open;
      what.hidden = !open;
      abbr.setAttribute('aria-expanded', String(open));
    };
    abbr.addEventListener('click', () => setWhat(!ufvkWhatOpen));
    abbr.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ufvkWhatOpen) { e.preventDefault(); setWhat(false); } });
    what.addEventListener('keydown', (e) => { if (e.key === 'Escape') setWhat(false); });

    // Step-by-step help (Zodl screenshots, explorer, by date); keeps its open state across re-renders.
    const how = birthdayHelp(() => (keyPresent() ? keyNetwork() : 'main'), (height) => {
      bdInput.value = String(height);
      if (errors.bd) { errors.bd = undefined; showFieldError('bd'); }
      updateEstimate();
      bdInput.focus();
    }, howOpen);
    how.addEventListener('toggle', () => { howOpen = how.open; });

    const form = h('form', { class: 'form', novalidate: true, autocomplete: 'off', 'aria-label': t('home.formAria') },
      h('div', { class: 'field' },
        h('div', { class: 'label-row' },
          h('span', { class: 'label-in' },
            h('label', { class: 'label', for: 'ufvk' }, t('key.labelText')), ' ', abbr),
          forgetBtn),
        what,
        h('div', { class: 'input' }, keyInput, eye),
        h('p', { id: 'ufvk-hint', class: 'hint' }, t('key.hint')),
        keyErrorEl,
      ),
      h('div', { class: 'field' },
        h('label', { class: 'label', for: 'birthday' }, t('birthday.label')),
        h('div', { class: 'input short' }, bdInput),
        h('p', { id: 'birthday-hint', class: 'hint' }, t('birthday.hint')),
        bdEstEl,
        bdErrorEl,
        how,
      ),
      h('div', { class: 'actions' },
        h('button', { type: 'submit', class: 'btn primary' }, t('scan.button')),
        h('button', { type: 'button', class: 'btn', onclick: () => void run('sample') }, t('sample.button')),
        h('button', { type: 'button', class: 'link json', 'aria-describedby': 'import-hint', onclick: () => fileInput.click() }, t('import.button')),
      ),
      h('p', { id: 'import-hint', class: 'hint import-hint' }, t('import.hint')),
    );
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
    return form;
  }

  // ---------- scan, in place of the form ----------
  function stageList(): { key: Key; done: boolean; now: boolean }[] {
    if (!busy) return [];
    if (busy.source === 'webzjs') {
      const order: ScanProgress['stage'][] = ['init', 'syncing', 'enhancing'];
      const idx = busy.stage === 'reading' || busy.stage === 'done' ? 2 : Math.max(0, order.indexOf(busy.stage));
      return (['scan.st.init', 'scan.st.syncing', 'scan.st.enhancing'] as Key[])
        .map((key, i) => ({ key, done: i < idx, now: i === idx }));
    }
    // UX2-04: sample rates are constants, so the sample has one step.
    if (busy.source === 'sample') return [{ key: 'scan.st.sample', done: false, now: true }];
    const idx = busy.stage === 'reading' || busy.stage === 'done' ? 1 : 0;
    return (['scan.st.import', 'scan.st.rates'] as Key[])
      .map((key, i) => ({ key, done: i < idx, now: i === idx }));
  }

  function scanPanel() {
    const b = busy!;
    const scan = b.source === 'webzjs';
    progressEl = h('section', { class: 'scanp', 'aria-labelledby': 'progress-title', 'aria-busy': 'true' },
      h('h2', { class: 'h3', id: 'progress-title', tabindex: '-1' }),
      h('ol', { class: 'stages', 'aria-label': t('scan.stagesAria') }),
      // Indeterminate on purpose: no aria-valuenow, so screen readers do not announce a fake percent.
      h('div', { class: 'bar', role: 'progressbar', 'aria-label': t('scan.barAria') }, h('i', {})),
      // Created empty and filled after insertion, so the first stage is announced too (M-20).
      h('p', { class: 'sr stage-live', role: 'status', 'aria-live': 'polite' }),
      h('p', { class: 'counters' }),
      scan ? h('div', { class: 'sees' },
        h('p', {}, h('b', {}, t('scan.host', { host: hostOf(b.network) })), ' ', t('scan.sees', { height: fmtInt(b.height) })),
        h('p', {}, t('scan.devtools')),
        h('p', { class: 'muted' }, t('progress.long')),
      ) : null,
      h('div', { class: 'cancel' },
        h('button', { type: 'button', class: 'btn', onclick: cancel }, t(scan ? 'progress.stopWaiting' : 'progress.cancel')),
        // Only a real scan can keep running in the background (M-36).
        scan ? h('p', { class: 'hint' }, t('scan.cancelHint')) : null),
    );
    paintProgress(false);
    requestAnimationFrame(() => paintProgress());
    return progressEl;
  }

  function paintProgress(announceStage = true) {
    if (!busy || !progressEl) return;
    const list = stageList();
    const cur = Math.max(0, list.findIndex((s) => s.now));
    progressEl.querySelector('#progress-title')!.textContent =
      t(busy.source === 'webzjs' ? 'scan.title' : 'scan.titleFile', { n: cur + 1, total: list.length });
    progressEl.querySelector('.stages')!.replaceChildren(...list.map((s) => h('li', {
      class: s.now ? 'now' : '', 'aria-current': s.now ? 'step' : undefined,
    }, h('span', {}, t(s.key)), h('span', { class: 'st' }, t(s.done ? 'scan.done' : s.now ? 'scan.now' : 'scan.wait')))));
    const liveEl = progressEl.querySelector<HTMLElement>('.stage-live')!;
    const stageText = t(list[cur].key);
    if (announceStage && liveEl.textContent !== stageText) liveEl.textContent = stageText; // announce stage changes only
    paintCounters();
  }

  function paintCounters() {
    if (!busy || !progressEl) return;
    const c = progressEl.querySelector<HTMLElement>('.counters');
    if (!c) return;
    // Only the localised elapsed time: the chain's raw English line stays in the developer details (M-11).
    // Block count from the chain's progress line, localised (the raw English line is never shown).
    const blocks = busy.stage === 'syncing' && busy.source === 'webzjs' ? /\d[\d,  ]*/.exec(busy.detail)?.[0] : null;
    const n = blocks ? Number(blocks.replace(/[^\d]/g, '')) : 0;
    c.replaceChildren(
      n ? h('span', { class: 'nw' }, t('progress.sync', { blocks: fmtInt(n) })) : '',
      n ? ' · ' : '',
      h('span', { class: 'nw' }, t('scan.elapsed', { t: elapsedText(Date.now() - busy.start) })));
  }

  // ---------- hero: one sample payment as two true column sums (M-07) ----------
  function hero(): HTMLElement {
    const L = lang();
    // Built once per language and never re-animated on later renders (M-51).
    if (heroCache?.lang === L && heroCache.cur === cur()) return heroCache.el;
    const row = (label: Key, sub: string, z: bigint, cls = '', mark = false) =>
      h('div', { class: `eq-row ${cls}` },
        h('div', { class: 'eq-l' }, h('b', {}, mark ? h('span', { class: 'mk' }, t(label)) : t(label)), h('span', {}, sub)),
        h('div', { class: `eq-n${cls.includes('eq-exp') ? ' out' : ''}` }, mark ? h('span', { class: 'mk' }, zecNode(z)) : zecNode(z)));
    const r = buildReport([HERO_TX], SAMPLE_RATES, {}, cur()).rows[0];
    const cell = (c: 'k' | 'u') => {
      const v = c === 'k' ? r.amountFiat : r.amountUsd;
      return h('span', { class: 'nw' }, v == null ? '—' : `${minorText(BigInt(Math.round(v * 100)), L)}${NBSP}${unit(c)}`);
    };
    const rate = t('hero.rate', { date: dayText(HERO.date, L), rate: rateText(r, L) }).replace(/ ZEC/g, `${NBSP}ZEC`);
    const el = h('aside', { class: 'eq', 'aria-label': t('hero.aria') },
      h('div', { class: 'eq-cap' },
        h('span', {}, t('hero.cap', { date: dayText(HERO.date, L), pool: poolName(HERO_TX.pool) })),
        h('span', { class: 'nw' }, `txid ${shortTxid(HERO.txid)}`)),
      h('div', { class: 'eq-lines' },
        // Block 1: what left the wallet. The rule is a true sum: −2.5 + 1.69985 = −0.80015.
        row('hero.spent', t('hero.spentSub', { date: dayText(HERO.noteDate, L) }), -HERO.spent),
        row('hero.change', t('hero.changeSub'), HERO_CHANGE, 'chg', true),
        h('div', { class: 'eq-sub', 'aria-hidden': 'true' }),
        row('hero.out', t('hero.outSub'), -HERO_OUT, 'eq-tot'),
        // Block 2: the same amount in the books. −0.8 + −0.00015 = −0.80015.
        h('div', { class: 'eq-book' }, t('hero.book')),
        row('hero.exp', t('hero.expSub', { memo: HERO_TX.memo ?? '' }), -HERO.expense, 'eq-exp'),
        row('hero.fee', t('hero.feeSub'), -HERO.fee),
        h('div', { class: 'eq-dbl', 'aria-hidden': 'true' }),
        row('hero.bookSum', t('hero.bookSumSub'), -HERO_OUT, 'eq-res'),
      ),
      h('div', { class: 'eq-fiat' },
        h('div', { class: 'v out' }, ...fiatOrder().map(cell)),
        h('p', { class: 'r' }, rate)),
      h('p', { class: 'eq-note' }, t('hero.note', {
        out: zecText(-HERO_OUT, L), exp: zecText(-HERO.expense, L), fee: zecText(-HERO.fee, L),
      })),
    );
    heroCache = { lang: L, cur: cur(), el };
    return el;
  }

  // ---------- failure and empty states ----------
  function sideList(title: Key, items: [Key, string | Node][]) {
    return h('aside', { class: 'side', 'aria-labelledby': 'h-side' },
      h('h2', { class: 'kicker', id: 'h-side' }, t(title)),
      h('dl', {}, ...items.map(([k, v]) => h('div', {}, h('dt', {}, t(k)), h('dd', {}, v)))));
  }

  /**
   * Stage name for the developer list. In «init» the scanner loads WASM, checks the key, then asks the
   * server for the tip: name the part that failed (SC-04, SC2-01, I18-2-06).
   */
  function stageName(f: Failure): string | null {
    if (!f.stage) return null;
    if (f.stage === 'init') {
      if (f.wasmLoad) return t('scan.st.init');
      if (f.kind === 'key') return t('stage.key');
      if (f.kind === 'network') return t('stage.connect');
    }
    return t(f.stage === 'init' ? 'scan.st.init' : f.stage === 'syncing' ? 'scan.st.syncing' : 'scan.st.enhancing');
  }

  function failureState(f: Failure) {
    const what: Key = f.source === 'webzjs' ? 'fail.whatScan' : f.source === 'import' ? 'fail.whatImport' : 'fail.whatSample';
    const items: [Key, string | Node][] = [];
    if (f.source === 'webzjs') {
      items.push(['side.server', `https://${hostOf(f.network)}`], ['side.net', t(f.network === 'main' ? 'net.main' : 'net.test')]);
      const st = stageName(f);
      if (st) items.push(['side.stage', st]);
      items.push(['side.sent', t(f.wasmLoad ? 'side.sentNone' : 'side.sentVal')]);
      // The chain's own progress line, untranslated on purpose (M-11).
      if (f.lastStep) items.push(['side.lastStep', h('span', { lang: 'en' }, f.lastStep)]);
    } else {
      items.push(f.source === 'import' ? ['side.file', f.fileName ?? 'JSON'] : ['side.source', t('sample.banner')]);
      items.push(['side.sent', t('side.noKey')]);
    }
    if (f.detail) items.push(['side.answer', h('span', { lang: 'en' }, f.detail)]);

    // C-10 A: the primary button does what the error needs.
    type Act = { key: Key; run: () => void };
    const retryAct: Act = { key: 'fail.retry', run: () => retry(f) };
    const sampleAct: Act = { key: 'sample.button', run: () => void run('sample') };
    const fileAct: Act = { key: 'fail.action.import', run: () => fileInput.click() };
    const keyAct: Act = { key: 'fail.action.key', run: () => newScan() };
    let primary: Act;
    const rest: Act[] = [];
    if (f.source === 'import') {
      primary = fileAct;
      rest.push(sampleAct);
    } else if (f.source === 'sample') {
      primary = retryAct;
    } else if (f.kind === 'key') {
      primary = keyAct;
      rest.push(sampleAct);
    } else if (f.kind === 'birthday') {
      // The chain says the birthday is above its tip: fix the height, the key has to be pasted again.
      primary = { key: 'fail.action.birthday', run: () => editBirthday() };
      rest.push(sampleAct);
    } else if (f.kind === 'wasm' || f.kind === 'isolation') {
      primary = sampleAct;
      rest.push({ key: 'import.button', run: () => fileInput.click() }, keyAct);
    } else {
      primary = retryAct;
      rest.push(sampleAct, { key: 'res.new', run: () => newScan() });
    }

    // QD2-03, UX2-02: the reason on its own “Error:” line, then an action under “What to do:”.
    let reason: string | null = null;
    let todo: string;
    if (f.tooBigMb) {
      reason = t('err.fileTooBig', { n: new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(f.tooBigMb), max: MAX_FILE_MB });
      todo = t('fail.do.tooBig', { max: MAX_FILE_MB });
    } else if (f.invalidRow) {
      reason = f.invalidRow.field === 'row'
        ? t('err.rowNotObject', { row: f.invalidRow.row })
        : t('err.rowField', { row: f.invalidRow.row, field: f.invalidRow.field });
      todo = t('fail.do.importRow');
    } else todo = t(`fail.do.${f.kind}` as Key);
    const title: Key = f.tooBigMb ? 'fail.title.tooBig'
      : f.wasmLoad && f.kind !== 'wasm' && f.kind !== 'isolation' ? 'fail.title.wasmLoad' : `fail.title.${f.kind}` as Key;

    return h('section', { class: 'wrap state grid', 'aria-labelledby': 'fail-title' },
      h('h1', { class: 'h2 t', id: 'fail-title', tabindex: '-1' }, t(title)),
      h('p', { class: 'what' }, t(what)),
      h('div', { class: 'do', role: 'alert' },
        reason ? h('p', { class: 'reason' }, h('b', {}, t('err.prefix')), ' ', reason) : null,
        h('p', { class: 'todo' }, h('b', {}, t('todo')), ' ', todo),
        // fail.whatScan already says the key was erased (M-33).
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: primary.run }, t(primary.key)),
          ...rest.map((a) => h('button', { type: 'button', class: 'btn', onclick: a.run }, t(a.key)))),
        f.source !== 'sample' && primary !== sampleAct ? h('p', { class: 'hint' }, t('fail.sampleHint')) : null,
      ),
      sideList('side.dev', items),
    );
  }

  function emptyState(d: Data) {
    const imp = d.source === 'import';
    const height = d.birthdayHeight ? fmtInt(d.birthdayHeight) : '—';
    const date = d.birthdayHeight ? fmtDate(utcDate(estimateTime(d.network, d.birthdayHeight))) : '';
    const items: [Key, string][] = [
      ['side.source', d.source === 'import' ? d.fileName ?? 'JSON' : `lightwalletd ${hostOf(d.network)}`],
    ];
    if (!imp) items.push(['side.net', t(d.network === 'main' ? 'net.main' : 'net.test')], ['side.from', height]);
    items.push(['side.found', '0']);
    return h('section', { class: 'wrap state grid', 'aria-labelledby': 'results-title' },
      h('h1', { class: 'h2 t', id: 'results-title', tabindex: '-1' }, t('empty.title')),
      h('p', { class: 'what' }, imp ? t('empty.whyImport') : t('empty.whatScan', { height })),
      imp ? null : h('div', { class: 'why' },
        h('h2', { class: 'kicker' }, t('empty.whyTitle')),
        h('p', {}, h('b', {}, t('empty.why1b')), ' ', t('empty.why1', { height, date })),
        h('p', {}, h('b', {}, t('empty.why2b')), ' ', t('empty.why2'))),
      h('div', { class: 'do' },
        h('p', { class: 'todo' }, h('b', {}, t('todo')), ' ', t(imp ? 'empty.todoImport' : 'empty.todo')),
        !imp && d.source === 'webzjs' ? h('p', { class: 'hint' }, t('empty.keyAgain')) : null,
        h('div', { class: 'actions' },
          imp ? h('button', { type: 'button', class: 'btn primary', onclick: () => fileInput.click() }, t('empty.actionImport'))
            : h('button', { type: 'button', class: 'btn primary', onclick: editBirthday }, t('empty.action')),
          h('button', { type: 'button', class: 'btn', onclick: () => newScan() }, t('res.new'))),
      ),
      sideList('side.scanned', items),
    );
  }

  // ---------- results ----------
  function resultsView(d: Data): HTMLElement[] {
    const sample = d.source === 'sample';
    const out: HTMLElement[] = [];
    if (sample) {
      const file = 'zcash-ledger-SAMPLE.csv';
      const text = t('sample.text');
      const at = text.indexOf(file);
      out.push(h('div', { class: 'wrap' }, h('div', { class: 'band', role: 'note' },
        h('b', {}, t('sample.lead')), ' ',
        h('span', {}, ...(at < 0 ? [text] : [text.slice(0, at), h('span', { class: 'nw' }, file), text.slice(at + file.length)])),
        h('button', { type: 'button', class: 'link', onclick: () => newScan() }, t('sample.own')))));
    }
    phEl = h('div', { class: 'res-head' });
    preEl = h('div', { class: 'res-pre' });
    bodyEl = h('div', { class: 'report' });
    out.push(phEl, preEl, toolsEl, bodyEl);
    paintReport();
    return out;
  }

  // ---------- memoised report (a language switch or a new type does not rebuild what did not change) ----------
  interface Cur { report: PricedReport; book: Book; full: Book; byId: Map<string, RawTx> }
  let memo: { key: string; cur: Cur } | null = null;
  function current(): Cur | null {
    if (!data) return null;
    const key = `${dataVersion}|${ovVersion}|${filter.from}|${filter.to}|${cur()}`;
    if (memo?.key === key) return memo.cur;
    const d = data;
    const currency = cur();
    const full = buildReport(d.txs, d.prices, d.overrides, currency);
    let report: PricedReport = full;
    if (filter.from || filter.to) {
      const inRange = (date: string) => !!date && (!filter.from || date >= filter.from) && (!filter.to || date <= filter.to);
      const txs = d.txs.filter((x) => x.timestamp != null && inRange(utcDate(x.timestamp)));
      const sub = buildReport(txs, d.prices, d.overrides, currency);
      const keep = new Set(txs.map((x) => x.txid));
      // Rows of the full report keep the wallet's running balance.
      report = { currency, rows: full.rows.filter((r) => keep.has(r.txid)), totals: sub.totals, byMonth: sub.byMonth };
    }
    const book = buildBook(report.rows, d.txs);
    const res: Cur = {
      report, book,
      // Pending rows are listed whatever the period: they often have no date yet (M-27).
      full: report === full ? book : buildBook(full.rows, d.txs),
      byId: new Map(d.txs.map((x) => [x.txid, x])),
    };
    memo = { key, cur: res };
    return res;
  }

  function syncPeriod() {
    const L = lang();
    const one = filter.from && filter.from === filter.to;
    const set = !!(filter.from || filter.to);
    const c = current();
    const dated = c ? c.full.lines.map((l) => l.row.date).filter(Boolean).sort() : [];
    const range = (a: string, b: string) => (a === b ? dayText(a, L) : `${dayText(a, L)} – ${dayText(b, L)}`);
    toolsEl.querySelector('.p-lab')!.textContent = `${t('filter.legend')}:`;
    // Testnet (TAZ) has no fiat at all, so there is nothing to pick.
    curSlot.hidden = data?.network === 'test';
    if (curBuilt !== L) {
      curBuilt = L;
      const options = CURRENCIES.map((code) => ({ code, symbol: currencySymbol(code), name: currencyTitle(code) }));
      const menu = currencyMenu('f-currency', 'f-currency-label', options, cur(), (code) => {
        setCurrency(code);
        heroCache = null;
        paintReport();
        announce(t('cur.done', { cur: `${code} · ${currencyTitle(code)}` }));
      });
      curSlot.replaceChildren(h('span', { class: 'label', id: 'f-currency-label' }, `${t('cur.label')}:`), menu);
    }
    if (!set) periodText.textContent = dated.length ? t('period.all', { range: range(dated[0], dated[dated.length - 1]) }) : t('period.allShort');
    else if (one) periodText.textContent = dayText(filter.from, L);
    else periodText.textContent = `${filter.from ? dayText(filter.from, L) : '…'} – ${filter.to ? dayText(filter.to, L) : '…'}`;
    periodToggle.textContent = t(periodOpen ? 'period.done' : 'period.change');
    periodToggle.setAttribute('aria-expanded', String(periodOpen));
    periodReset.textContent = t('filter.reset');
    periodReset.hidden = !set; // only when a period is set (M-13, QD-12)
    periodFields.hidden = !periodOpen;
    periodFields.querySelector('legend')!.textContent = t('filter.aria');
    const labels = periodFields.querySelectorAll('label');
    labels[0].textContent = t('filter.from');
    labels[1].textContent = t('filter.to');
    const today = new Date().toISOString().slice(0, 10);
    const reversed = Boolean(filter.from && filter.to && filter.from > filter.to);
    for (const i of [fFrom, fTo]) { i.lang = L; i.max = today; }
    // A11-2-04: a reversed range marks the field and points at the message.
    fTo.setAttribute('aria-invalid', String(reversed));
    if (reversed) fTo.setAttribute('aria-describedby', 'period-msg'); else fTo.removeAttribute('aria-describedby');
  }

  function paintReport() {
    const cc = current();
    if (!data || !cc || !phEl || !bodyEl || !preEl) return;
    const d = data;
    const { report, book, full } = cc;
    const reversed = Boolean(filter.from && filter.to && filter.from > filter.to);
    const sample = d.source === 'sample';
    const testnet = d.network === 'test';
    coin = testnet ? 'TAZ' : 'ZEC';
    const phone = isPhone();
    const L = lang();
    syncPeriod();

    // header: title, source, counts; actions
    const sourceText = sample ? t('res.source.sample')
      : d.source === 'import' ? t('res.source.import', { file: d.fileName ?? 'JSON' })
        : t('res.source.webzjs', { net: t(d.network === 'main' ? 'net.main' : 'net.test') });
    const sub = [d.source === 'webzjs' && d.birthdayHeight ? t('res.blocks', { height: fmtInt(d.birthdayHeight) }) : '', sourceText]
      .filter(Boolean).join(' · ');
    const c = book.counts;
    const counts: (Node | string)[] = [t('cnt.in', { n: c.inTotals })];
    if (c.internal) counts.push(t('cnt.int', { n: c.internal }));
    if (full.counts.pending) counts.push(t('cnt.pend', { n: full.counts.pending }));
    if (c.partial) counts.push(t('cnt.part', { n: c.partial }));
    if (c.expired) counts.push(t('cnt.expired', { n: c.expired }));
    const nOv = Object.keys(d.overrides).length;
    if (nOv) {
      counts.push(h('span', {}, t('ovr.count', { n: nOv }), ' · ',
        h('button', {
          type: 'button', class: 'link inline', onclick: () => {
            d.overrides = {};
            ovVersion++;
            paintReport();
            announce(t('ovr.resetDone'));
            document.getElementById('results-title')?.focus({ preventScroll: true });
          },
        }, t('ovr.resetAll'))));
    }
    const pendingInCsv = report.rows.filter((r) => r.status === 'pending').length;
    const csvBtn = h('button', {
      type: 'button', class: 'btn primary', disabled: !report.rows.length, onclick: () => exportCsv(d),
    }, t(sample ? 'csv.buttonSample' : 'csv.button'));
    // Excel: the same rows with real numbers in columns, opens in any locale (main's .xlsx export).
    const xlsxBtn = h('button', {
      type: 'button', class: 'btn', disabled: !report.rows.length, onclick: () => exportXlsx(d),
    }, t(sample ? 'xlsx.buttonSample' : 'xlsx.button'));
    const newBtn = h('button', { type: 'button', class: 'btn', onclick: () => newScan() }, t('res.new'));
    // SC2-02: a file or the sample used no key, so there is nothing to forget.
    forgetBtn = d.source === 'webzjs'
      ? h('button', { type: 'button', class: 'btn danger', onclick: forget, hidden: !keyPresent() }, t('forget.button')) : null;

    phEl.replaceChildren(h('div', { class: 'wrap ph grid' },
      h('div', { class: 't' },
        h('h1', { class: 'h2', id: 'results-title', tabindex: '-1' }, t(sample ? 'res.titleSample' : 'res.title')),
        h('p', { class: 'sub' }, sub),
        keyErasedAfterScan && d.source === 'webzjs' ? h('p', { class: 'sub' }, t('res.keyErased')) : null,
        h('p', { class: 'cnt' }, ...counts.flatMap((x, i) => {
          const node = typeof x === 'string' ? h('span', { class: 'nw' }, x) : x;
          return i ? [' · ', node] : [node];
        }))),
      h('div', { class: 'a' },
        h('div', { class: 'a-row' }, forgetBtn, newBtn, xlsxBtn, csvBtn),
        h('p', { class: 'hint' }, t('csv.warn')),
        // M-02: the CSV has pending rows that the screen totals leave out; say it next to the button.
        pendingInCsv ? h('p', { class: 'hint csv-pend' }, t('csv.pendingNote', { n: fmtInt(pendingInCsv) })) : null),
    ));

    preEl.replaceChildren();
    const parts: (HTMLElement | null)[] = [];
    const resetBtn = () => h('button', { type: 'button', class: 'btn', onclick: resetPeriod }, t('filter.reset'));

    if (!report.rows.length) {
      // Nothing for this period, or nothing at all because every transaction expired (M-13).
      const set = !!(filter.from || filter.to);
      const msg = reversed ? t('err.period') : set ? t('empty.period') : t('empty.allExpired', { n: fmtInt(c.expired) });
      parts.push(h('div', { class: 'wrap' }, h('div', { class: 'empty-period', role: 'status', id: 'period-msg' },
        h('p', {}, msg), set ? resetBtn() : null)));
      if (full.pending.length) parts.push(pendingBlock(full.pending, phone, cc.byId));
      bodyEl.replaceChildren(...parts.filter(Boolean) as HTMLElement[]);
      return;
    }

    if (d.pricesFailed) {
      const retryBtn = h('button', { type: 'button', class: 'link' }, t('price.retry'));
      retryBtn.addEventListener('click', async () => {
        retryBtn.disabled = true;
        const p = await loadPrices();
        if (data !== d) return;
        if (!noPrices(p)) {
          d.prices = p;
          d.pricesFailed = false;
          dataVersion++;
          paintReport();
          announce(t('price.loaded'));
        } else {
          retryBtn.disabled = false;
          announce(t('price.failed'));
        }
      });
      parts.push(h('div', { class: 'wrap' }, h('p', { class: 'warn-line', role: 'status' }, icon('warn'),
        h('span', {}, t('price.failed'), ' ', retryBtn))));
    }
    if (c.partial) parts.push(partialNotice(c.partial, d.source));
    if (c.feeUnknown) parts.push(h('div', { class: 'wrap' }, h('p', { class: 'warn-line' }, icon('warn'), h('span', {}, t('totals.incomplete', { n: plural('row', c.feeUnknown) })))));
    // A late birthday misses early income, so the balance dips below zero somewhere: say so (main QA fix).
    if (d.source === 'webzjs' && report.rows.some((r) => r.balanceZec < 0)) {
      parts.push(h('div', { class: 'wrap' }, h('p', { class: 'warn-line' }, icon('warn'), h('span', {}, t('warn.negative'), ' ',
        h('button', { type: 'button', class: 'link inline', onclick: editBirthday }, t('empty.action'))))));
    }

    const box = h('div', { class: 'wrap ledger-box' });
    const notes: string[] = [];
    if (testnet) notes.push(t('net.testnetNote'));
    else if (!d.pricesFailed && (book.missingRowsK || book.missingRowsU)) {
      // «*» ties the note to the marked totals (C-02 A).
      notes.push(`* ${t('totals.missing', { n: plural('row', Math.max(book.missingRowsK, book.missingRowsU)) })}`);
    }
    const provisional = report.rows.filter((r) => r.provisionalPrice && (r.amountZec || r.feeZec)).length;
    if (provisional) notes.push(t('price.provisionalNote', { n: plural('tx', provisional) }));
    const notesEl = notes.length ? h('p', { class: 'hint sum-notes', id: 'sum-notes' }, notes.join(' '),
      // ZJ2-01: the live testnet path has no fiat; one click shows what the books look like with it.
      testnet ? h('span', {}, ' ', h('button', { type: 'button', class: 'link inline', onclick: () => openSample() }, t('net.sampleLink'))) : null) : null;

    if (!book.lines.length) {
      // Only pending rows: no all-zero equation, no empty table (M-28).
      parts.push(h('div', { class: 'wrap' }, h('p', { class: 'empty-period', role: 'status' },
        t('pend.only', { n: fmtInt(full.pending.length) }))));
      parts.push(pendingBlock(full.pending, phone, cc.byId));
      bodyEl.replaceChildren(...parts.filter(Boolean) as HTMLElement[]);
      return;
    }

    const sumNode = c.inTotals
      ? summary(book, phone)
      // Internal transfers only: there is no income or expense, only fees (M-28).
      : h('p', { class: 'sum-int', role: 'note' }, t('sum.internalOnly', { fee: zecText(book.totals.fee.z, L), unit: coin }));
    const sumBlock = h('div', { class: 'wrap ledger-box sum-box' }, sumNode, notesEl);
    if (phone) preEl.replaceChildren(sumBlock); // phone: the figures come before the period control (M-42)
    else box.append(sumNode, ...(notesEl ? [notesEl] : []));

    const skip = h('a', { class: 'link skip', href: '#totals' }, t('skip.totals'));
    skip.addEventListener('click', (e) => {
      e.preventDefault();
      const tf = document.getElementById('totals');
      tf?.scrollIntoView({ block: 'center' });
      tf?.focus({ preventScroll: true });
    });
    const region = h('div', {
      class: 'scroll', tabindex: '0', role: 'region',
      'aria-label': `${t('journal.title')}, ${t('table.word')}`,
    }, ledgerTable(book, phone, sample, cc.byId));
    const wrap = h('div', { class: 'scroll-wrap' }, region);
    if (phone) {
      // Fade only while there is more to the right (M-42).
      const sync = () => {
        wrap.classList.toggle('scrolled', region.scrollLeft > 0);
        wrap.classList.toggle('at-end', region.scrollLeft + region.clientWidth >= region.scrollWidth - 1);
      };
      region.addEventListener('scroll', sync, { passive: true });
      requestAnimationFrame(sync);
      box.append(skip, h('p', { class: 'scroll-hint' }, t('res.scrollHint')), wrap);
    } else {
      // Sticky header only works when the box does not scroll sideways (AD-12, see style.css .scroll.fits).
      // PF2-02: measured only when the width changes (not when “Show more” adds height), and in
      // one layout: the table's own width against the box, without removing the class first.
      let lastW = -1;
      const fit = () => {
        const w = region.clientWidth;
        if (w === lastW) return;
        lastW = w;
        const table = region.firstElementChild as HTMLElement | null;
        region.classList.toggle('fits', !!table && table.offsetWidth <= w + 1);
      };
      requestAnimationFrame(fit);
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => requestAnimationFrame(fit)).observe(wrap);
      box.append(skip, wrap);
    }
    box.append(h('p', { class: 'sr', id: 'type-keys' }, t('row.typeKeys')));
    parts.push(box);
    if (full.pending.length) parts.push(pendingBlock(full.pending, phone, cc.byId));
    if (!testnet) {
      const tax = taxStatement(report.rows, report.currency, currencySymbol(report.currency), grouping, sample, (value) => { grouping = value; }, taxOpen);
      tax.addEventListener('toggle', () => { taxOpen = tax.open; });
      parts.push(tax);
    }
    bodyEl.replaceChildren(...parts.filter(Boolean) as HTMLElement[]);
  }

  function partialNotice(n: number, source: Source) {
    return h('div', { class: 'wrap' }, h('div', { class: 'notice grid', role: 'status' },
      h('h2', { class: 'k h3' }, t('part.title', { n })),
      h('div', { class: 'v' },
        h('p', {}, t('part.text')),
        h('p', { class: 'todo' }, h('b', {}, t('todo')), ' ', t(source === 'import' ? 'part.doImport' : 'part.do'))),
      h('div', { class: 'a' }, source === 'import'
        ? h('button', { type: 'button', class: 'btn', onclick: () => fileInput.click() }, t('empty.actionImport'))
        : h('button', { type: 'button', class: 'btn', onclick: () => newScan() }, t('part.action'))),
    ));
  }

  function exportName(d: Data, report: PricedReport, ext: 'csv' | 'xlsx') {
    const dated = report.rows.map((r) => r.date).filter(Boolean).sort();
    const from = filter.from || dated[0] || new Date().toISOString().slice(0, 10);
    const to = filter.to || dated[dated.length - 1] || from;
    // The name carries the period, so two different files never share one name (M-27).
    const span = from === to ? from : `${from}_${to}`;
    // The sample keeps its documented name; a chosen period is added, as for files (UX2-05).
    return d.source === 'sample' ? `zcash-ledger-SAMPLE${filter.from || filter.to ? `-${span}` : ''}.${ext}`
      : `zcash-ledger-${span}${d.network === 'test' ? '-testnet' : ''}.${ext}`;
  }

  function exportCsv(d: Data) {
    // A double click gives one file (M-60).
    if (Date.now() - csvAt < 1000) return;
    csvAt = Date.now();
    const c = current();
    if (!c) return;
    const name = exportName(d, c.report, 'csv');
    download(name, toCsv(c.report, d.network), 'text/csv;charset=utf-8');
    say(t('csv.done', { file: name }));
  }

  function exportXlsx(d: Data) {
    if (Date.now() - xlsxAt < 1000) return;
    xlsxAt = Date.now();
    const c = current();
    if (!c) return;
    const name = exportName(d, c.report, 'xlsx');
    const headers = {
      date: t('xl.date'), type: t('xl.type'), amount_zec: t('xl.amountZec'), fee_zec: t('xl.feeZec'),
      price_usd: t('xl.priceUsd'), amount_usd: t('xl.amountUsd'), price_fiat: t('xl.priceFiat'),
      amount_fiat: t('xl.amountFiat'), balance_zec: t('xl.balanceZec'), fee_usd: t('xl.feeUsd'), fee_fiat: t('xl.feeFiat'),
      memo: t('xl.memo'), txid: t('xl.txid'), height: t('xl.height'),
      pool: t('xl.pool'), status: t('xl.status'), complete: t('xl.complete'), price_provisional: t('xl.provisional'),
    };
    const values = {
      income: t('income'), expense: t('expense'), transfer: t('transfer'), fee: t('fee'),
      confirmed: t('xl.confirmed'), pending: t('xl.pending'), yes: t('xl.yes'), no: t('xl.no'), total: t('xl.total'),
      ...Object.fromEntries((Object.keys(POOL_NAME) as RawTx['pool'][]).map((k) => [k, poolName(k)])),
    };
    download(name, toXlsx(ledgerSheet(c.report, { sheet: t('xl.sheet'), headers, values })),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    say(t('xlsx.done', { file: name }));
  }

  // ---------- summary above the table: the same signed figures as the tfoot ----------
  type Term = Group | 'bal';
  const sumOf = (b: Book, k: Term): Sum => (k === 'bal' ? b.net : b.totals[k]);
  const coverOf = (b: Book, k: Term) => b.cover[k === 'bal' ? 'net' : k];
  /** Colour only a non-zero figure: a zero is ink-2 (M-28). */
  const signCls = (k: Term, v: bigint) => (v === 0n ? 'zero' : k === 'in' ? 'inc' : k === 'out' ? 'out' : '');

  /** No fiat for this total: no posting has a rate, or testnet (TAZ has no price, «—» even for 0). */
  const fiatNa = (b: Book, k: Term, c: 'k' | 'u') => coin === 'TAZ' || fiatUnknown(coverOf(b, k)[c]);
  /**
   * The total is a lower bound (M-06, AD-06, ZJ2-02): an unknown fee, or compact-only rows whose
   * outgoing amounts and fees may be missing. The same «≥» in ZEC and in fiat.
   */
  function lowerBound(b: Book, k: Term): Key | null {
    const partial = b.lines.some((l) => l.partial);
    if (k === 'fee' && b.counts.feeUnknown) return 'row.feeUnknown';
    if ((k === 'fee' || k === 'out') && partial) return 'row.partial';
    return null;
  }

  /** One total in one currency: «—» when no posting has a rate, a marker when some are missing (C-02 A). */
  function totalFig(b: Book, k: Term, c: 'z' | 'k' | 'u'): (Node | string)[] {
    const v = sumOf(b, k)[c];
    const lb = lowerBound(b, k);
    const ge = lb ? h('span', { class: 'ge', title: t(lb) }, '≥') : '';
    if (c === 'z') return [ge, zecNode(v)];
    const cv: Cover = coverOf(b, k)[c];
    if (fiatNa(b, k, c)) return [dashNode(noRateText(c))];
    // The sign of a total that rounds to 0,00 comes from the priced postings only (AS2-01).
    const out: (Node | string)[] = [ge, fiatNode(v, cv.z)];
    if (cv.missing) {
      const n = k === 'bal' ? (c === 'k' ? b.missingRowsK : b.missingRowsU) : cv.missing;
      out.push(h('sup', { class: 'miss', 'aria-hidden': 'true' }, '*'), h('span', { class: 'sr' }, ` ${t('sum.without', { n: plural('tx', n) })}`));
    }
    return out;
  }

  /** “incl. 2 incomplete” / “fee unknown: 1” under a total (M-06). */
  function termNote(b: Book, k: Term): string {
    const notes: string[] = [];
    const p = b.partialIn[k === 'bal' ? 'net' : k];
    if (p && k !== 'fee') notes.push(t('sum.inclPartial', { n: fmtInt(p) }));
    if (k === 'fee' && b.counts.feeUnknown) notes.push(t('sum.feeUnknownN', { n: fmtInt(b.counts.feeUnknown) }));
    return notes.join(' · ');
  }

  function summary(b: Book, phone: boolean) {
    const terms: [Term, Key][] = [['in', 'income'], ['out', 'expense'], ['fee', 'sum.fees'], ['bal', 'sum.bal']];
    const cs: ('z' | 'k' | 'u')[] = ['z', ...reportFiat()];
    const fig = (k: Term, c: 'z' | 'k' | 'u') => {
      const v = sumOf(b, k)[c];
      const unknown = c !== 'z' && fiatNa(b, k, c);
      return h('span', { class: `v ${c} ${k === 'bal' ? 'b ' : ''}${unknown ? 'na' : signCls(k, v)}`, 'data-sum': `${k}:${c}` },
        ...totalFig(b, k, c), h('span', { class: 'u' }, NBSP + unit(c)));
    };
    const anyNote = terms.some(([k]) => termNote(b, k));
    if (phone) {
      const s = h('div', { class: 'sum ph', role: 'group', 'aria-label': t('sum.aria') });
      for (const [k, label] of terms) {
        const note = termNote(b, k);
        s.append(h('div', { class: `term${k === 'bal' ? ' bal' : ''}` },
          h('span', { class: 'lab' }, t(label)), fig(k, 'z'),
          h('span', { class: 'fx' }, ...cs.slice(1).flatMap((c, i) => (i ? [h('span', { class: 'sep' }, ' · '), fig(k, c)] : [fig(k, c)]))),
          note ? h('span', { class: 'note' }, note) : null));
      }
      return s;
    }
    const grid = (ts: [Term, Key][], cls: string) => {
      const g = h('div', { class: cls, role: 'group', 'aria-label': t('sum.aria') });
      // CSSOM, not a style attribute: the CSP has no 'unsafe-inline' for styles.
      g.style.gridTemplateColumns = ts.map(([k]) => (k === 'bal' ? 'auto auto auto' : 'auto auto')).join(' ');
      cs.forEach((c, ci) => ts.forEach(([k, label]) => {
        if (k === 'bal') g.append(h('span', { class: 'eqs', 'aria-hidden': 'true' }, ci ? '' : '='));
        g.append(h('span', { class: `lab${k === 'bal' ? ' b' : ''}` }, ci ? '' : t(label)), fig(k, c));
      }));
      if (anyNote) {
        for (const [k] of ts) {
          if (k === 'bal') g.append(h('span', {}));
          g.append(h('span', {}), h('span', { class: 'note' }, termNote(b, k)));
        }
      }
      return g;
    };
    if (!isNarrow()) return grid(terms, 'sum dk');
    // 761–1279 px: Income / Expense / Fees on line 1, then “= Total” (M-01).
    const s = h('div', { class: 'sum dk split' });
    s.append(grid(terms.slice(0, 3), 'sum-g'), grid(terms.slice(3), 'sum-g bal'));
    s.firstElementChild!.removeAttribute('aria-label');
    s.lastElementChild!.removeAttribute('aria-label');
    s.setAttribute('role', 'group');
    s.setAttribute('aria-label', t('sum.aria'));
    for (const g of s.children) g.removeAttribute('role');
    return s;
  }

  // ---------- the ledger table ----------
  type Col = 'date' | 'type' | 'memo' | 'pool' | 'z' | 'k' | 'u' | 'bal' | 'txid';
  function columns(phone: boolean): Col[] {
    const f = reportFiat();
    // desk reads like a journal (description before amounts); phone puts Date+type, ZEC and the chosen currency first.
    // “Balance” is the running wallet balance, the column fixtures/expected.md is keyed by (M-09).
    return phone ? ['date', 'z', ...f, 'memo', 'pool', 'bal', 'txid'] : ['date', 'type', 'memo', 'pool', 'z', ...f, 'bal', 'txid'];
  }
  const HEAD: Record<Col, Key> = {
    date: 'col.date', type: 'col.type', memo: 'col.memoShort', pool: 'col.pool',
    z: 'col.zec', k: 'col.kzt', u: 'col.usdShort', bal: 'col.balanceShort', txid: 'col.txid',
  };
  const headText = (c: Col) => (c === 'z' ? coin : c === 'bal' ? t('col.balanceShort', { unit: coin })
    : c === 'k' ? t('col.kzt', { cur: `${cur()}, ${currencySymbol(cur())}` }) : t(HEAD[c]));

  function ledgerTable(b: Book, phone: boolean, sample: boolean, byId: Map<string, RawTx>) {
    const cols = columns(phone);
    const anyPartial = b.lines.some((l) => l.partial);
    const table = h('table', { class: `led ${phone ? 'phone' : 'desk'}${anyPartial ? ' has-part' : ''}` },
      h('caption', { class: 'sr' }, t('journal.title')),
      h('colgroup', {}, ...cols.map((c) => h('col', { class: `c-${c}` }))),
      h('thead', {}, h('tr', {}, ...cols.map((c) =>
        h('th', { scope: 'col', class: `h-${c}${['z', 'k', 'u', 'bal'].includes(c) ? ' r' : ''}` }, headText(c))))),
    );
    // Oldest first, like buildReport, the CSV and fixtures/expected.md; the totals close the column (C-04 A).
    const rowsOf = (l: BookLine): HTMLElement[] => {
      const out: HTMLElement[] = [txRow(l, cols, phone, byId)];
      const hasCalc = sample && l.row.txid === HERO.txid && l.row.category === 'expense';
      if (l.fee || l.feeUnknown) out.push(feeRow(l, cols, phone));
      // Phone: the “How it was counted” button comes after the fee, never between an expense and its fee (M-42).
      if (hasCalc && phone) out.push(h('tr', { class: 'discrow' }, h('td', { colspan: String(cols.length) }, h('div', { class: 'pin' }, discBtn()))));
      if (hasCalc) out.push(calcRow(l, cols, phone));
      return out;
    };
    const tb = h('tbody', {});
    const total = b.lines.length;
    const upto = Math.min(shown, total);
    for (const l of b.lines.slice(0, upto)) tb.append(...rowsOf(l));
    table.append(tb);
    if (upto < total) {
      const moreRow = h('tr', { class: 'more' });
      const btn = h('button', { type: 'button', class: 'btn' });
      const label = () => {
        const left = total - shown;
        btn.textContent = t('more.button', { n: fmtInt(Math.min(PAGE, left)) });
        moreRow.querySelector('.more-left')!.textContent = t('more.left', { n: fmtInt(left) });
      };
      moreRow.append(h('td', { colspan: String(cols.length) }, btn, ' ', h('span', { class: 'more-left hint' })));
      tb.append(moreRow);
      label();
      btn.addEventListener('click', () => {
        const start = shown;
        shown = Math.min(shown + PAGE, total);
        const frag = document.createDocumentFragment();
        let first: HTMLElement | null = null;
        for (const l of b.lines.slice(start, shown)) {
          const rs = rowsOf(l);
          first ??= rs[0];
          frag.append(...rs);
        }
        moreRow.before(frag);
        announce(t('more.shown', { a: fmtInt(start + 1), b: fmtInt(shown), n: fmtInt(total) }));
        if (shown >= total) {
          moreRow.remove();
          table.querySelector('tr.allnote')?.remove();
        } else label();
        if (first) {
          first.tabIndex = -1;
          first.focus({ preventScroll: false });
        }
      });
    }
    table.append(tfoot(b, cols, phone, upto < total));
    return table;
  }

  function cellsRow(cols: Col[], cells: Partial<Record<Col, HTMLTableCellElement | null>>, cls: string) {
    const tr = h('tr', { class: cls });
    for (const c of cols) {
      const v = cells[c];
      if (v === null) continue; // spanned
      tr.append(v ?? h('td', { class: `c-${c}` }));
    }
    return tr;
  }

  const numTd = (c: 'z' | 'k' | 'u', m: Money, grp: string | null, cls: string) => {
    const v = c === 'z' ? m.z : c === 'k' ? m.k : m.u;
    if (v == null) return h('td', { class: `r z c-${c} na` }, dashNode(noRateText(c as 'k' | 'u')));
    return h('td', { class: `r z c-${c} ${v === 0n ? 'zero' : cls}`, 'data-col': c, 'data-grp': grp ?? undefined },
      c === 'z' ? zecNode(v) : fiatNode(v, m.z));
  };

  /**
   * M-31: an internal transfer has no type to choose (a plain tag), a sent payment can only be
   * an expense or internal. Received payments can be anything (e.g. a refund booked as internal).
   */
  function typeControl(row: PricedRow, raw: RawTx | undefined, dateText: string) {
    const kind = raw?.kind ?? 'received';
    if (kind === 'internal') {
      return h('span', { class: `tag cat-${row.category} hlz` }, t(CATEGORY_KEY[row.category]));
    }
    // FD2-01: money that came in is never an expense (that would book a negative expense),
    // money that went out is never income.
    const allowed: Category[] = kind === 'sent' ? ['expense', 'transfer'] : ['income', 'transfer'];
    const amount = raw ? zecText(BigInt(raw.amountZat), lang(), 'none') : '';
    const select = h('select', {
      'aria-label': t('row.typeAriaFull', { date: dateText, amount, unit: coin }), 'data-txid': row.txid,
      'aria-describedby': 'type-keys',
      class: `tag cat-${row.category}${row.category === 'transfer' ? ' hlz' : ''}`,
    }, ...allowed.map((c) => h('option', { value: c, selected: c === row.category }, t(CATEGORY_KEY[c]))));
    const commit = () => {
      if (!data || select.value === row.category) return;
      const v = select.value as Category;
      if (raw && v === defaultCategory(raw)) delete data.overrides[row.txid];
      else data.overrides[row.txid] = v;
      ovVersion++;
      repaintKeepFocus(row.txid);
    };
    // UX2-01: arrow keys on a closed select only preview a type; Enter applies it, Escape or leaving the
    // field puts it back. A choice from the opened list (mouse, touch, Alt+↓, Space) applies at once.
    let viaKeys = false;
    select.addEventListener('pointerdown', () => { viaKeys = false; });
    select.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        if (select.value !== row.category) { e.preventDefault(); viaKeys = false; commit(); }
      } else if (e.key === 'Escape') {
        if (select.value !== row.category) { e.preventDefault(); select.value = row.category; }
        viaKeys = false;
      } else if (e.key === ' ' || e.altKey || e.key === 'Tab') viaKeys = false;
      else if (e.key.length === 1 || /^(Arrow|Home|End|Page)/.test(e.key)) viaKeys = true;
    });
    select.addEventListener('change', () => { if (!viaKeys) commit(); });
    select.addEventListener('blur', () => { viaKeys = false; if (select.value !== row.category) select.value = row.category; });
    return select;
  }

  /** After a type change: repaint, then put the focus back on the same row's control (M-14 d). */
  function repaintKeepFocus(txid: string) {
    paintReport();
    requestAnimationFrame(() => {
      const el = bodyEl?.querySelector<HTMLElement>(`select[data-txid="${CSS.escape(txid)}"]`)
        ?? bodyEl?.querySelector<HTMLElement>(`[data-row="${CSS.escape(txid)}"]`);
      el?.focus({ preventScroll: true });
    });
  }

  function txRow(l: BookLine, cols: Col[], phone: boolean, byId: Map<string, RawTx>) {
    const r = l.row;
    const L = lang();
    const raw = byId.get(r.txid);
    const internal = l.grp === null;
    const dateText = r.date ? dayText(r.date, L) : t('row.noDate');
    const changed = !!data?.overrides[r.txid];
    const revert = changed ? h('button', {
      type: 'button', class: 'link inline small', 'data-row': r.txid, onclick: () => {
        if (!data) return;
        delete data.overrides[r.txid];
        ovVersion++;
        repaintKeepFocus(r.txid);
      },
    }, t('ovr.revert')) : null;
    const typeBox = h('span', { class: 'type' }, typeControl(r, raw, dateText),
      // M-19: a re-categorisation leaves a visible trace on its row.
      changed ? h('span', { class: 'small ovr' }, t('ovr.mark'), ' · ', revert) : null,
      l.partial ? h('span', { class: 'small part-note' }, t('row.partial')) : null,
      r.provisionalPrice ? h('span', { class: 'small muted' }, t('price.provisional')) : null);
    // The block height under the date: expected.md is keyed by it (M-09).
    const heightNode = r.height != null ? h('span', { class: 'blk small mono hgt' }, `#${fmtInt(r.height)}`) : null;
    const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {};
    if (phone) cells.date = h('th', { scope: 'row', class: 'c-date' }, h('span', { class: 'num d' }, dateText), heightNode, typeBox);
    else {
      cells.date = h('th', { scope: 'row', class: 'c-date num' }, h('span', { class: 'nw' }, dateText), heightNode);
      cells.type = h('td', { class: 'c-type' }, typeBox);
    }
    const memo = h('td', { class: `c-memo memo${internal ? ' muted' : ''}` });
    if (l.partial && !r.memo) memo.append(h('span', { class: 'blk unk' }, t('row.memoUnknown')));
    else {
      // A pool migration has no memo but a clear reason (M-50).
      if (internal && !r.memo && r.pool === 'mixed') memo.append(h('span', { class: 'muted' }, t('row.poolMigration')));
      else memo.append(memoNode(r.memo));
      if (l.partial) memo.append(h('span', { class: 'blk unk small' }, t('row.memoUnknown')));
    }
    if (internal && !phone) memo.append(h('span', { class: 'blk small muted' }, t('row.intNote')));
    const sample = data?.source === 'sample';
    if (!phone && sample && r.txid === HERO.txid && r.category === 'expense') memo.append(' ', discBtn());
    cells.memo = memo;
    cells.pool = h('td', { class: 'c-pool' }, h('span', { class: 'pool nw' }, poolName(r.pool)));
    cells.txid = h('td', { class: 'c-txid' }, txidNode(r.txid));
    cells.bal = h('td', { class: 'r z c-bal muted-n' }, zecNode(zatOf(r.balanceZec), 'neg'));
    const cls = internal ? 'muted-n' : l.grp === 'in' ? 'inc' : 'out';
    if (internal) {
      // “0 · moved 0.5”: the same meaning as the CSV (amount 0) and expected.md (ZJ-12).
      cells.z = h('td', { class: 'r z c-z muted-n' }, zecNode(0n, 'none'),
        l.v.z !== 0n ? h('span', { class: 'blk small moved' }, t('row.moved', { z: zecText(l.v.z, L, 'none') })) : null);
      cells.k = h('td', { class: 'r c-k muted na' }, dashNode(t('row.excluded')));
      cells.u = h('td', { class: 'r c-u muted na' }, dashNode(t('row.excluded')));
    } else {
      for (const c of ['z', 'k', 'u'] as const) cells[c] = numTd(c, l.v, l.v.z !== 0n ? l.grp : null, cls);
    }
    return cellsRow(cols, cells, `tx${internal ? ' int' : ''}${l.partial ? ' part' : ''}`);
  }

  function feeRow(l: BookLine, cols: Col[], phone: boolean) {
    const labelCol: Col = phone ? 'date' : 'memo';
    const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {};
    // The fee line carries its parent's date for screen readers (M-41).
    const ctx = h('span', { class: 'sr' }, `${l.row.date ? dayText(l.row.date, lang()) : t('row.noDate')}: `);
    if (l.fee) {
      cells[labelCol] = h('td', { class: `c-${labelCol} lbl` }, ctx, t(phone ? 'row.feeShort' : 'row.fee'));
      for (const c of ['z', 'k', 'u'] as const) cells[c] = numTd(c, l.fee, 'fee', '');
    } else {
      cells[labelCol] = h('td', { class: `c-${labelCol} lbl warn-text` }, ctx, phone ? `${t('row.feeShort')}: ?` : t('row.feeUnknownLong'));
      for (const c of ['z', 'k', 'u'] as const) cells[c] = h('td', { class: `r z c-${c} muted na` }, dashNode(t('row.feeUnknown')));
    }
    return cellsRow(cols, cells, `fee${l.partial ? ' part-fee' : ''}`);
  }

  function discBtn() {
    const b = h('button', {
      type: 'button', class: 'disc', 'aria-expanded': String(calcOpen), 'aria-controls': 'calc-hero',
    }, t('calc.toggle'));
    b.addEventListener('click', () => {
      calcOpen = !calcOpen;
      b.setAttribute('aria-expanded', String(calcOpen));
      const row = document.getElementById('calc-hero');
      if (row) row.hidden = !calcOpen;
    });
    return b;
  }

  function calcRow(l: BookLine, cols: Col[], phone: boolean) {
    const L = lang();
    const r = l.row;
    const tr = h('tr', { class: 'calc', id: 'calc-hero', hidden: !calcOpen });
    // desk: spans Memo → ZEC, so its figures end on the ZEC column edge; phone: full width, pinned left
    const lead = phone ? 0 : cols.indexOf('memo');
    const span = phone ? cols.length : cols.indexOf('z') - lead + 1;
    for (let i = 0; i < lead; i++) tr.append(h('td', {}));
    const line = (label: Key, z: bigint, cls = '', mark = false) => h('div', { class: `cl ${cls}` },
      h('span', {}, mark ? h('span', { class: 'mk' }, t(label)) : t(label)),
      h('span', { class: 'n' }, mark ? h('span', { class: 'mk' }, zecNode(z)) : zecNode(z)));
    const rate = t('calc.rate', { date: dayText(r.date, L), rate: rateText(r, L) }).replace(/ ZEC/g, `${NBSP}ZEC`);
    tr.append(h('td', { colspan: String(span) }, h('div', { class: 'calc-in' },
      // Two true sums, as in the hero (M-07).
      line('hero.spent', -HERO.spent),
      line('hero.change', HERO_CHANGE, 'chg', true),
      line('hero.out', -HERO_OUT, 's'),
      h('div', { class: 'cl book' }, h('span', {}, t('hero.book')), h('span', {})),
      line('hero.exp', -HERO.expense, 'out'),
      line('hero.fee', -HERO.fee),
      line('hero.bookSum', -HERO_OUT, 'res'),
      h('p', { class: 'say' }, t('calc.say', { out: zecText(-HERO_OUT, L), exp: zecText(-HERO.expense, L), fee: zecText(-HERO.fee, L) })),
      h('p', { class: 'say muted' }, rate, ' ', txidNode(r.txid)),
    )));
    for (let i = lead + span; i < cols.length; i++) tr.append(h('td', {}));
    return tr;
  }

  function tfoot(b: Book, cols: Col[], phone: boolean, truncated: boolean) {
    const tf = h('tfoot', { id: 'totals', tabindex: '-1' });
    if (truncated) {
      // The totals are over the whole book, not only the rows painted so far (C-03).
      tf.append(h('tr', { class: 'allnote' }, h('th', { scope: 'colgroup', colspan: String(cols.length), class: 'lab' },
        t('foot.allRows', { n: fmtInt(b.lines.length) }))));
    }
    const lines: [Term, Key, string][] = [
      ['in', 'income', t('foot.inNote')], ['out', 'expense', t('foot.outNote')], ['fee', 'sum.fees', t('foot.feeNote')],
      ['bal', 'foot.bal', t('foot.balNote')],
    ];
    lines.forEach(([k, label, note], i) => {
      const v = sumOf(b, k);
      const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {
        date: h('th', { scope: 'row', class: 'c-date lab', colspan: phone ? undefined : '2' }, t(label)),
        memo: h('td', { class: 'c-memo ex' }, note),
      };
      if (!phone) cells.type = null;
      for (const c of ['z', 'k', 'u'] as const) {
        const unknown = c !== 'z' && fiatNa(b, k, c);
        cells[c] = h('td', { class: `r z tot ${unknown ? 'na' : signCls(k, v[c])}`, 'data-tot': `${k}:${c}` }, ...totalFig(b, k, c));
      }
      tf.append(cellsRow(cols, cells, k === 'bal' ? 'bal' : i === 0 ? 'first' : ''));
    });
    // The caveats get their own row under the double rule (M-06).
    const caveats = [termNote(b, 'bal'), termNote(b, 'fee')].filter(Boolean);
    if (caveats.length) {
      tf.append(h('tr', { class: 'caveat' }, h('td', { colspan: String(cols.length), class: 'ex' }, caveats.join(' · '))));
    }
    return tf;
  }

  function pendingBlock(lines: BookLine[], phone: boolean, byId: Map<string, RawTx>) {
    const cols = columns(phone);
    const L = lang();
    const tb = h('tbody', {});
    // PF2-03: real wallets have a few pending transactions; a file with hundreds shows the first page.
    const cap = Math.min(lines.length, PAGE);
    for (const l of lines.slice(0, cap)) {
      const r = l.row;
      const raw = byId.get(r.txid);
      // “pending” is said by the heading and, without a date, by the date cell: not again here (AD2-02).
      const tag = h('span', { class: 'type' }, h('span', { class: 'tag muted' }, t(CATEGORY_KEY[r.category])));
      // No date yet: say so instead of a bare dash (M-18).
      const dateText = r.date ? dayText(r.date, L) : t('row.awaiting');
      const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {
        date: phone ? h('th', { scope: 'row', class: 'c-date' }, h('span', { class: 'num d' }, dateText), tag)
          : h('th', { scope: 'row', class: 'c-date num' }, dateText),
        type: h('td', { class: 'c-type' }, tag),
        memo: h('td', { class: 'c-memo memo muted' }, memoNode(r.memo)),
        pool: h('td', { class: 'c-pool' }, h('span', { class: 'pool' }, poolName(r.pool))),
        z: h('td', { class: 'r z c-z muted-n' }, zecNode(raw && raw.kind === 'internal' ? 0n : l.v.z, l.grp ? 'always' : 'none')),
        k: h('td', { class: 'r c-k muted na' }, dashNode(t('row.excluded'))),
        u: h('td', { class: 'r c-u muted na' }, dashNode(t('row.excluded'))),
        txid: h('td', { class: 'c-txid' }, txidNode(r.txid)),
      };
      tb.append(cellsRow(cols, cells, 'tx'));
      if (l.fee) {
        // A pending payment's fee, muted and outside the totals like the payment (M-28).
        const fc: Partial<Record<Col, HTMLTableCellElement | null>> = {
          [phone ? 'date' : 'memo']: h('td', { class: `c-${phone ? 'date' : 'memo'} lbl muted` },
            h('span', { class: 'sr' }, `${dateText}: `), t(phone ? 'row.feeShort' : 'row.fee')),
          z: h('td', { class: 'r z c-z muted-n' }, zecNode(l.fee.z)),
        };
        tb.append(cellsRow(cols, fc, 'fee'));
      }
    }
    return h('section', { class: 'wrap after', 'aria-labelledby': 'h-pend' },
      h('h2', { class: 'k', id: 'h-pend' }, t('pend.title')),
      // Said once under the heading, not on every row (M-28).
      h('p', { class: 'hint pend-note' }, t('pend.note')),
      cap < lines.length ? h('p', { class: 'hint' }, t('pend.more', { n: fmtInt(cap), total: fmtInt(lines.length) })) : null,
      h('div', { class: 'scroll-wrap' }, h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': `${t('pend.title')}, ${t('table.word')}` },
        h('table', { class: `led pendt ${phone ? 'phone' : 'desk'}` },
          h('colgroup', {}, ...cols.map((c) => h('col', { class: `c-${c}` }))),
          h('thead', { class: 'sr' }, h('tr', {}, ...cols.map((c) => h('th', { scope: 'col' }, headText(c))))),
          tb))));
  }

  function shortTxid(txid: string) {
    return txid.length > 12 ? `${txid.slice(0, 4)}…${txid.slice(-4)}` : txid;
  }

  function txidNode(txid: string) {
    const short = shortTxid(txid);
    const copy = h('button', {
      type: 'button', class: 'copy', 'aria-label': `${t('row.copy')} ${short}`, title: t('row.copy'),
      onclick: () => {
        // A11-2-02: a blocked or missing clipboard is said, never silent.
        const fail = () => say(t('row.copyFail'));
        if (!navigator.clipboard) { fail(); return; }
        navigator.clipboard.writeText(txid).then(() => say(t('row.copied')), fail);
      },
    }, icon('copy'));
    return h('span', { class: 'txid nw' }, h('span', { title: txid }, short), copy);
  }

  /** Untrusted memo: control and bidi characters shown as visible codes, cut by code points (M-39). */
  function memoNode(rawMemo: string): Node {
    if (!rawMemo) return h('span', { class: 'muted' }, t('row.noMemo'));
    const memo = cleanMemo(rawMemo);
    const { text: short, cut } = truncateMemo(memo, 60);
    if (!cut) return h('span', { class: 'memo-t' }, memo);
    const btn = h('button', { type: 'button', class: 'memo-toggle', 'aria-expanded': 'false' }, short);
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? memo : short;
    });
    return btn;
  }

  setLang(getLang());
  render();
  try {
    if (sessionStorage.getItem(CANCEL_FLAG)) {
      sessionStorage.removeItem(CANCEL_FLAG);
      say(t('progress.cancelled'));
      keyInput.focus();
    }
  } catch { /* storage disabled */ }
}
