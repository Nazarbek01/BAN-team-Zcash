import { getScanner, LIGHTWALLETD_URL } from '../chain';
import { ImportScanner, TransactionError } from '../chain/import';
import { SAMPLE_PRICES, SAMPLE_TXS } from '../chain/mock';
import { toCsv } from '../ledger/csv';
import { fetchDailyPrices, KZT, type DailyPrices } from '../ledger/prices';
import { buildReport, utcDate, type PricedReport, type PricedRow } from '../ledger/report';
import type { Grouping } from '../ledger/tax';
import type {
  Category, Network, PriceTable, RawTx, ScanProgress, Scanner,
} from '../types';
import {
  buildBook, dayText, minorText, NBSP, priceText, zecParts, zecText,
  type Book, type BookLine, type Money, type SignMode, type Sum,
} from './book';
import { download, h, icon } from './dom';
import {
  fmtDate, fmtInt, fmtMonth, fmtKzt, fmtUsd, fmtZec, getLang, LANG_LABEL, LANGS, plural, setLang, t,
  type Key, type Lang,
} from './i18n';
import { taxStatement } from './tax';
import {
  checkBirthday, checkKey, classifyError, estimateTime, looksLikeSeed, MIN_BIRTHDAY, scrub,
  type FailKind,
} from './validate';

const REPO_URL = 'https://github.com/Nazarbek01/BAN-team-Zcash';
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
  /** Re-categorisations, in memory only: they contain txids, so never in localStorage. */
  overrides: Record<string, Category>;
}

interface Failure {
  kind: FailKind; detail: string; keyErased: boolean; source: Source;
  stage?: ScanProgress['stage']; network: Network; fileName?: string; invalidRow?: TransactionError;
}
interface FieldError { key: Key; vars?: Record<string, string | number> }

const CATEGORY_KEY: Record<Category, Key> = { income: 'income', expense: 'expense', transfer: 'transfer.short' };
const POOL_NAME: Record<RawTx['pool'], string | Key> = {
  orchard: 'Orchard', sapling: 'Sapling', transparent: 'Transparent', ironwood: 'Ironwood',
  mixed: 'pool.mixed', unknown: 'pool.unknown',
};
const poolName = (p: RawTx['pool']) => { const n = POOL_NAME[p]; return n.includes('.') ? t(n as Key) : n; };

/** WebKit/Blink mask a text field with dots without making it a password (no "save password" prompt). */
const CAN_MASK = typeof CSS !== 'undefined' && CSS.supports('-webkit-text-security', 'disc');
const PHONE = typeof matchMedia !== 'undefined' ? matchMedia('(max-width: 760px)') : null;
const isPhone = () => !!PHONE?.matches;

// ---------- the hero example: one payment of the sample wallet, typeset as a column sum ----------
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

/**
 * Sample mode: illustrative ZEC/USD from mock.ts, converted to KZT with the real NBK USD/KZT
 * of that day from the bundled price snapshot (same origin, works offline from third parties).
 * Falls back to a round illustrative rate if the snapshot cannot be read. Loaded once.
 */
let samplePricesPromise: Promise<DailyPrices> | null = null;
function samplePrices(): Promise<DailyPrices> {
  samplePricesPromise ??= (async () => {
    const usd: PriceTable = { ...SAMPLE_PRICES };
    let real: DailyPrices = {};
    try { real = await fetchDailyPrices(0, 0); } catch { /* fallback below */ }
    const kzt: PriceTable = {};
    for (const [day, price] of Object.entries(usd)) {
      const rUsd = real[day];
      const rKzt = real[KZT]?.[day];
      const usdKzt = rUsd && rKzt ? rKzt / rUsd : 500;
      kzt[day] = Math.round(price * usdKzt * 10_000) / 10_000;
    }
    return Object.assign(usd, { [KZT]: kzt }) as DailyPrices;
  })();
  return samplePricesPromise;
}

const lang = (): Lang => getLang();
/** English is the international version: USD leads, KZT second. */
const usdFirst = () => getLang() === 'en';
const fiatOrder = (): ('k' | 'u')[] => (usdFirst() ? ['u', 'k'] : ['k', 'u']);
const unit = (c: 'z' | 'k' | 'u') => (c === 'z' ? 'ZEC' : t(c === 'k' ? 'unit.kzt' : 'unit.usd'));

/** ZEC figure with dimmed trailing zeros (kept at AA contrast in CSS). */
function zecNode(z: bigint, mode: SignMode = 'always'): HTMLElement {
  const p = zecParts(z, lang(), mode);
  return h('span', { class: 'n nw' }, p.head, p.tail ? h('span', { class: 'dim' }, p.tail) : null);
}
const minorNode = (c: bigint, mode: SignMode = 'always') => h('span', { class: 'n nw' }, minorText(c, lang(), mode));
const elapsedText = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const hostOf = (n: Network) => new URL(LIGHTWALLETD_URL[n]).host;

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
  let heroPrices: DailyPrices | null = null;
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
    placeholder: '2800000', 'aria-describedby': 'birthday-hint birthday-est birthday-error',
  });
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', tabindex: '-1', 'aria-hidden': 'true' });
  const toast = h('p', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  let toastTimer = 0;

  // Elements rebuilt by render(); kept here so small updates do not need a full render.
  let keyErrorEl: HTMLElement | null = null;
  let bdErrorEl: HTMLElement | null = null;
  let bdEstEl: HTMLElement | null = null;
  let forgetBtn: HTMLButtonElement | null = null;
  let progressEl: HTMLElement | null = null;
  let reportEl: HTMLElement | null = null;
  let heroEl: HTMLElement | null = null;
  let periodEl: HTMLElement | null = null;

  // ---------- helpers ----------
  const keyPresent = () => keyInput.value.trim().length > 0;
  const keyNetwork = (): Network => (keyInput.value.trim().toLowerCase().startsWith('uviewtest1') ? 'test' : 'main');

  function say(msg: string) {
    toast.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.textContent = ''; }, 4500);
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

  function validateBirthday(network: Network): ReturnType<typeof checkBirthday> {
    const r = checkBirthday(bdInput.value, network);
    errors.bd = r.ok ? undefined : { key: r.error, vars: r.vars && { tip: fmtInt(Number(r.vars.tip)) } };
    showFieldError('bd');
    return r;
  }

  function updateEstimate() {
    if (!bdEstEl) return;
    const n = Number(bdInput.value.replace(/[\s_.,]/g, ''));
    const valid = Number.isInteger(n) && n >= MIN_BIRTHDAY;
    const ts = valid ? estimateTime(keyNetwork(), n) : 0;
    bdEstEl.hidden = !valid || ts * 1000 > Date.now();
    if (!bdEstEl.hidden) bdEstEl.textContent = t('birthday.estimate', { date: fmtDate(utcDate(ts)) });
  }

  // ---------- events on persistent controls ----------
  keyInput.addEventListener('input', () => {
    if (looksLikeSeed(keyInput.value)) {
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
  bdInput.addEventListener('blur', () => { if (bdInput.value.trim()) validateBirthday(keyNetwork()); });
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (f) void run('import', f);
  });
  // The ledger has a phone layout (Date+type, ZEC, ₸ first); switch it when the width crosses 760px.
  PHONE?.addEventListener('change', () => { if (view === 'results') paintReport(); });

  // ---------- actions ----------
  function submit() {
    if (busy) return;
    // Preserve the explanation when blur has already erased sensitive input.
    if (!keyPresent() && (errors.key?.key === 'err.keySpend' || errors.key?.key === 'err.seed')) {
      keyInput.focus();
      return;
    }
    const k = validateKey();
    const b = validateBirthday(k.ok ? k.network : keyNetwork());
    if (!k.ok) { keyInput.focus(); return; }
    if (!b.ok) { bdInput.focus(); return; }
    void run('webzjs');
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
    const onProgress = (p: ScanProgress) => {
      if (id !== runId || !busy) return;
      // No percent: WebZjs sync() cannot report one. Localised stage + the scanner's own detail line.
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
      if (source === 'sample') {
        onProgress({ stage: 'reading', message: t('progress.prices') });
        prices = await samplePrices();
        for (const tx of txs) tx.complete ??= true;
      } else if (txs.some(x => x.timestamp != null)) {
        onProgress({ stage: 'reading', message: t('progress.prices') });
        prices = await fetchDailyPrices();
      }
      if (id !== runId) return;
      data = { txs, prices, network, source, fileName: file?.name, birthdayHeight, overrides: {} };
      filter.from = '';
      filter.to = '';
      calcOpen = true;
      stop();
      view = 'results';
      render();
      window.scrollTo(0, 0);
      document.getElementById('results-title')?.focus({ preventScroll: true });
    } catch (e) {
      ufvk = '';
      if (id !== runId) return;
      const raw = e instanceof Error ? e.message : String(e);
      const kind = source === 'import' ? 'import' : classifyError(raw);
      // Only our validator produces safe field-level details. A wallet error can echo a key.
      const detail = e instanceof TransactionError ? scrub(e.message) : '';
      const erased = source === 'webzjs';
      if (erased) eraseKey();
      failure = {
        kind, detail, keyErased: erased, source, stage: busy?.stage, network, fileName: file?.name,
        invalidRow: e instanceof TransactionError ? e : undefined,
      };
      stop();
      view = 'form';
      render();
      window.scrollTo(0, 0);
      document.getElementById('fail-title')?.focus({ preventScroll: true });
    }
  }

  function cancel() {
    runId++; // results of the running scan are ignored from now on
    busy = null;
    clearInterval(busyTimer);
    if (lastSource === 'webzjs') eraseKey();
    render();
    say(t('progress.cancelled'));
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

  function newScan() {
    if (busy) return;
    toast.textContent = '';
    errors.key = errors.bd = undefined;
    data = null;
    view = 'form';
    failure = null;
    render();
    window.scrollTo(0, 0);
    keyInput.focus();
  }

  function editBirthday() {
    newScan();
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
    progressEl = reportEl = heroEl = periodEl = null;
    let content: HTMLElement[];
    if (view === 'results' && data) content = data.txs.length ? resultsView(data) : [emptyState(data)];
    else if (failure && !busy) content = [failureState(failure)];
    else content = [homeView()];
    root.replaceChildren(
      header(),
      h('main', { id: 'main' }, ...content),
      footer(),
      toast,
      fileInput,
    );
  }

  function header() {
    const switcher = h('div', { class: 'lang', role: 'group', 'aria-label': t('lang.label') },
      ...LANGS.map((l: Lang) => h('button', {
        type: 'button', lang: l, 'aria-pressed': String(l === getLang()),
        onclick: () => { if (l !== getLang()) { toast.textContent = ''; setLang(l); render(); } },
      }, LANG_LABEL[l])));
    const brand = h('a', { class: 'brand', href: '/', 'aria-label': t('brand.home') },
      // The logo lives only here (N5).
      h('img', { class: 'logo', src: '/logo.svg', alt: '', width: '28', height: '28' }),
      'Zcash Ledger');
    brand.addEventListener('click', (e) => { e.preventDefault(); newScan(); });
    return h('header', { class: 'top' }, h('div', { class: 'wrap' }, brand, switcher));
  }

  function footer() {
    const sha = COMMIT?.slice(0, 7);
    return h('footer', { class: 'foot' },
      h('div', { class: 'wrap grid' },
        h('a', { href: REPO_URL, rel: 'noopener noreferrer' }, t('foot.code')),
        h('a', { href: `${REPO_URL}/blob/main/webzjs/ledger.patch`, rel: 'noopener noreferrer' }, t('foot.patch')),
        h('span', {}, t('foot.rates')),
        sha ? h('a', { href: `${REPO_URL}/commit/${COMMIT}`, rel: 'noopener noreferrer' }, t('foot.build', { sha }))
          : h('span', {}, t('foot.dev')),
      ),
      getLang() === 'kk' ? h('div', { class: 'wrap' }, h('p', { class: 'draft hint' }, t('kk.draft'))) : null,
    );
  }

  // ---------- home: headline, who sees what, form (or scan in place), hero sum ----------
  function homeView(): HTMLElement {
    const page = h('div', { class: 'wrap home grid' },
      h('h1', { class: 'display hl', id: 'intro-title' }, t('home.title')),
      h('p', { class: 'promise' }, t('home.promise')),
      whoSees(),
      busy ? scanPanel() : keyForm(),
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

    const form = h('form', { class: 'form', novalidate: true, autocomplete: 'off', 'aria-label': t('home.formAria') },
      h('div', { class: 'field' },
        h('div', { class: 'label-row' },
          h('label', { class: 'label', for: 'ufvk' }, `${t('key.labelText')} (`,
            h('abbr', { class: 'abbr', tabindex: '0', title: t('key.whatText') }, 'UFVK'), ')'),
          forgetBtn),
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
        h('details', { class: 'more' }, h('summary', {}, t('birthday.how')), h('p', { class: 'hint' }, t('birthday.howText'))),
      ),
      h('div', { class: 'actions' },
        h('button', { type: 'submit', class: 'btn primary' }, t('scan.button')),
        h('button', { type: 'button', class: 'btn', onclick: () => void run('sample') }, t('sample.button')),
        h('button', { type: 'button', class: 'link json', title: t('import.hint'), onclick: () => fileInput.click() }, t('import.button')),
      ),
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
    const idx = busy.stage === 'reading' || busy.stage === 'done' ? 1 : 0;
    return ([busy.source === 'sample' ? 'scan.st.sample' : 'scan.st.import', 'scan.st.rates'] as Key[])
      .map((key, i) => ({ key, done: i < idx, now: i === idx }));
  }

  function scanPanel() {
    const b = busy!;
    progressEl = h('section', { class: 'scanp', 'aria-labelledby': 'progress-title', 'aria-busy': 'true' },
      h('h2', { class: 'h3', id: 'progress-title' }),
      h('ol', { class: 'stages', 'aria-label': t('scan.stagesAria') }),
      // Indeterminate on purpose: no aria-valuenow, so screen readers do not announce a fake percent.
      h('div', { class: 'bar', role: 'progressbar', 'aria-label': t('scan.barAria') }, h('i', {})),
      h('p', { class: 'sr stage-live', role: 'status', 'aria-live': 'polite' }),
      h('p', { class: 'counters' }),
      b.source === 'webzjs' ? h('div', { class: 'sees' },
        h('p', {}, h('b', {}, t('scan.host', { host: hostOf(b.network) })), ' ', t('scan.sees', { height: fmtInt(b.height) })),
        h('p', {}, t('scan.devtools')),
        h('p', { class: 'muted' }, t('progress.long')),
      ) : null,
      h('div', { class: 'cancel' },
        h('button', { type: 'button', class: 'btn', onclick: cancel }, t('progress.cancel')),
        h('p', { class: 'hint' }, t('scan.cancelHint'))),
    );
    paintProgress();
    return progressEl;
  }

  function paintProgress() {
    if (!busy || !progressEl) return;
    const list = stageList();
    const cur = Math.max(0, list.findIndex((s) => s.now));
    progressEl.querySelector('#progress-title')!.textContent = t('scan.title', { n: cur + 1, total: list.length });
    progressEl.querySelector('.stages')!.replaceChildren(...list.map((s) => h('li', {
      class: s.now ? 'now' : '', 'aria-current': s.now ? 'step' : undefined,
    }, h('span', {}, t(s.key)), h('span', { class: 'st' }, t(s.done ? 'scan.done' : s.now ? 'scan.now' : 'scan.wait')))));
    const live = progressEl.querySelector<HTMLElement>('.stage-live')!;
    const stageText = t(list[cur].key);
    if (live.textContent !== stageText) live.textContent = stageText; // announce stage changes only
    paintCounters();
  }

  function paintCounters() {
    if (!busy || !progressEl) return;
    const c = progressEl.querySelector<HTMLElement>('.counters');
    if (!c) return;
    const parts = [t('scan.elapsed', { t: elapsedText(Date.now() - busy.start) })];
    // The chain module's own line (block counts) only for a real scan; sample and file steps are already named.
    if (busy.detail && busy.source === 'webzjs') parts.push(busy.detail);
    c.replaceChildren(...parts.flatMap((p, i) => (i ? [' · ', h('span', { class: 'nw' }, p)] : [h('span', { class: 'nw' }, p)])));
  }

  // ---------- hero: one sample payment as a typeset column sum ----------
  function hero(): HTMLElement {
    const row = (label: Key, sub: string, z: bigint, cls = '', mark = false) =>
      h('div', { class: `eq-row ${cls}` },
        h('div', { class: 'eq-l' }, h('b', {}, mark ? h('span', { class: 'mk' }, t(label)) : t(label)), h('span', {}, sub)),
        h('div', { class: `eq-n${cls === 'eq-res' ? ' out' : ''}` }, mark ? h('span', { class: 'mk' }, zecNode(z)) : zecNode(z)));
    const fiat = h('div', { class: 'eq-fiat' });
    if (heroPrices) {
      const r = buildReport([HERO_TX], heroPrices).rows[0];
      const cell = (c: 'k' | 'u') => {
        const v = c === 'k' ? r.amountKzt : r.amountUsd;
        return h('span', { class: 'nw' }, v == null ? '—' : `${minorText(BigInt(Math.round(v * 100)), lang())}${NBSP}${unit(c)}`);
      };
      fiat.append(
        h('div', { class: 'v out' }, ...fiatOrder().map(cell)),
        h('p', { class: 'r' }, t('hero.rate', {
          date: dayText(HERO.date, lang()),
          usd: r.priceUsd != null ? `${priceText(r.priceUsd, lang())}${NBSP}${unit('u')}` : '—',
          kzt: r.priceKzt != null ? `${priceText(r.priceKzt, lang())}${NBSP}${unit('k')}` : '—',
        })),
      );
    }
    const L = lang();
    heroEl = h('aside', { class: 'eq', 'aria-label': t('hero.aria') },
      h('div', { class: 'eq-cap' },
        h('span', {}, t('hero.cap', { date: dayText(HERO.date, L), pool: poolName(HERO_TX.pool) })),
        h('span', { class: 'nw' }, `txid ${shortTxid(HERO.txid)}`)),
      h('div', { class: 'eq-lines' },
        row('hero.spent', t('hero.spentSub', { date: dayText(HERO.noteDate, L) }), -HERO.spent),
        row('hero.change', t('hero.changeSub'), HERO_CHANGE, 'chg', true),
        h('div', { class: 'eq-sub', 'aria-hidden': 'true' }),
        row('hero.out', t('hero.outSub'), -HERO_OUT),
        row('hero.fee', t('hero.feeSub'), -HERO.fee),
        row('hero.exp', t('hero.expSub', { memo: HERO_TX.memo ?? '' }), -HERO.expense, 'eq-res'),
        h('div', { class: 'eq-dbl', 'aria-hidden': 'true' }),
      ),
      fiat,
      h('p', { class: 'eq-note' }, t('hero.note', {
        out: zecText(-HERO_OUT, L), exp: zecText(-HERO.expense, L), fee: zecText(-HERO.fee, L),
      })),
    );
    if (!heroPrices) {
      void samplePrices().then((p) => {
        heroPrices = p;
        if (heroEl?.isConnected) heroEl.replaceWith(hero());
      });
    }
    return heroEl;
  }

  // ---------- failure and empty states ----------
  function sideList(title: Key, items: [Key, string][]) {
    return h('aside', { class: 'side', 'aria-labelledby': 'h-side' },
      h('h2', { class: 'kicker', id: 'h-side' }, t(title)),
      h('dl', {}, ...items.map(([k, v]) => h('div', {}, h('dt', {}, t(k)), h('dd', {}, v)))));
  }

  function failureState(f: Failure) {
    const what: Key = f.source === 'webzjs' ? 'fail.whatScan' : f.source === 'import' ? 'fail.whatImport' : 'fail.whatSample';
    const items: [Key, string][] = [];
    if (f.source === 'webzjs') {
      items.push(['side.server', `https://${hostOf(f.network)}`], ['side.net', t(f.network === 'main' ? 'net.main' : 'net.test')]);
      if (f.stage) items.push(['side.stage', t(f.stage === 'init' ? 'scan.st.init' : f.stage === 'syncing' ? 'scan.st.syncing' : 'scan.st.enhancing')]);
      items.push(['side.sent', t('side.sentVal')]);
    } else {
      items.push(f.source === 'import' ? ['side.file', f.fileName ?? 'JSON'] : ['side.source', t('sample.banner')]);
      items.push(['side.sent', t('side.noKey')]);
    }
    if (f.detail) items.push(['side.answer', f.detail]);
    return h('section', { class: 'wrap state grid', 'aria-labelledby': 'fail-title' },
      h('h1', { class: 'h2 t', id: 'fail-title', tabindex: '-1' }, t(`fail.title.${f.kind}` as Key)),
      h('p', { class: 'what' }, t(what)),
      h('div', { class: 'do', role: 'alert' },
        h('p', { class: 'todo' }, h('b', {}, t('todo')), ' ',
          f.invalidRow ? t('err.row', { row: f.invalidRow.row, field: f.invalidRow.field }) : t(`fail.do.${f.kind}` as Key)),
        f.keyErased ? h('p', { class: 'hint' }, t('fail.keyErased')) : null,
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: () => retry(f) }, t('fail.retry')),
          f.source !== 'sample' ? h('button', { type: 'button', class: 'btn', onclick: () => void run('sample') }, t('sample.button')) : null,
          h('button', { type: 'button', class: 'btn', onclick: newScan }, t('res.new'))),
        f.source !== 'sample' ? h('p', { class: 'hint' }, t('fail.sampleHint')) : null,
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
          h('button', { type: 'button', class: 'btn', onclick: newScan }, t('res.new'))),
      ),
      sideList('side.scanned', items),
    );
  }

  // ---------- results ----------
  function resultsView(d: Data): HTMLElement[] {
    const sample = d.source === 'sample';
    forgetBtn = h('button', { type: 'button', class: 'btn danger', onclick: forget, hidden: !keyPresent() }, t('forget.button'));
    const from = h('input', { id: 'f-from', type: 'date', value: filter.from });
    const to = h('input', { id: 'f-to', type: 'date', value: filter.to });
    const onFilter = () => { filter.from = from.value; filter.to = to.value; paintReport(); };
    from.addEventListener('change', onFilter);
    to.addEventListener('change', onFilter);
    periodEl = h('fieldset', { class: 'period' },
      h('legend', { class: 'sr' }, t('filter.aria')),
      h('span', { class: 'label' }, t('filter.legend')),
      h('label', { for: 'f-from' }, t('filter.from')), h('div', { class: 'input date' }, from),
      h('label', { for: 'f-to' }, t('filter.to')), h('div', { class: 'input date' }, to),
      h('button', { type: 'button', class: 'link', onclick: () => { from.value = to.value = ''; onFilter(); } }, t('filter.reset')),
    );
    reportEl = h('div', { class: 'report' });
    const out: HTMLElement[] = [];
    if (sample) {
      out.push(h('div', { class: 'wrap' }, h('div', { class: 'band', role: 'note' },
        h('b', {}, t('sample.lead')), h('span', {}, ` ${t('sample.text')}`),
        h('button', { type: 'button', class: 'link', onclick: newScan }, t('sample.own')))));
    }
    out.push(reportEl);
    paintReport();
    return out;
  }

  /** Report for the selected period. */
  function periodReport(d: Data): PricedReport {
    const full = buildReport(d.txs, d.prices, d.overrides);
    if (!filter.from && !filter.to) return full;
    const inRange = (date: string) => !!date && (!filter.from || date >= filter.from) && (!filter.to || date <= filter.to);
    const txs = d.txs.filter((x) => x.timestamp != null && inRange(utcDate(x.timestamp)));
    const sub = buildReport(txs, d.prices, d.overrides);
    const keep = new Set(txs.map((x) => x.txid));
    return { rows: full.rows.filter((r) => keep.has(r.txid)), totals: sub.totals, byMonth: sub.byMonth };
  }

  function paintReport(focusTxid?: string) {
    if (!data || !reportEl || !periodEl) return;
    const d = data;
    const report = periodReport(d);
    const book = buildBook(report.rows, d.txs);
    const reversed = Boolean(filter.from && filter.to && filter.from > filter.to);
    const sample = d.source === 'sample';
    const L = lang();

    // header: title, period, source, counts; actions
    const dated = book.lines.map((l) => l.row.date).filter(Boolean).sort();
    const range = dated.length ? `${dayText(dated[0], L)} – ${dayText(dated[dated.length - 1], L)}` : '';
    const sourceText = sample ? t('res.source.sample')
      : d.source === 'import' ? t('res.source.import', { file: d.fileName ?? 'JSON' })
        : t('res.source.webzjs', { net: t(d.network === 'main' ? 'net.main' : 'net.test') });
    const sub = [range, d.source === 'webzjs' && d.birthdayHeight ? t('res.blocks', { height: fmtInt(d.birthdayHeight) }) : '', sourceText]
      .filter(Boolean).join(' · ');
    const c = book.counts;
    const counts = [t('cnt.in', { n: c.inTotals })];
    if (c.internal) counts.push(t('cnt.int', { n: c.internal }));
    if (c.pending) counts.push(t('cnt.pend', { n: c.pending }));
    if (c.partial) counts.push(t('cnt.part', { n: c.partial }));
    const csvBtn = h('button', {
      type: 'button', class: 'btn primary', disabled: !report.rows.length, onclick: () => exportCsv(d),
    }, t(sample ? 'csv.buttonSample' : 'csv.button'));

    const ph = h('div', { class: 'wrap ph grid' },
      h('div', { class: 't' },
        h('h1', { class: 'h2', id: 'results-title', tabindex: '-1' }, t(sample ? 'res.titleSample' : 'res.title')),
        h('p', { class: 'sub' }, sub),
        keyErasedAfterScan && d.source === 'webzjs' ? h('p', { class: 'sub' }, t('res.keyErased')) : null,
        h('p', { class: 'cnt' }, ...counts.flatMap((x, i) => (i ? [' · ', h('span', { class: 'nw' }, x)] : [h('span', { class: 'nw' }, x)])))),
      h('div', { class: 'a' },
        h('div', { class: 'a-row' }, forgetBtn ?? null,
          h('button', { type: 'button', class: 'btn', onclick: newScan }, t('res.new')),
          csvBtn),
        h('p', { class: 'hint' }, t('csv.warn'))),
    );
    const tools = h('div', { class: 'wrap tools' }, periodEl);

    const parts: (HTMLElement | null)[] = [ph, tools];
    if (!report.rows.length) {
      parts.push(h('div', { class: 'wrap' }, h('div', { class: 'empty-period', role: 'status' },
        h('p', {}, t(reversed ? 'err.period' : 'empty.period')),
        h('button', {
          type: 'button', class: 'btn', onclick: () => {
            filter.from = filter.to = '';
            periodEl?.querySelectorAll<HTMLInputElement>('input[type=date]').forEach((i) => { i.value = ''; });
            paintReport();
          },
        }, t('filter.reset')))));
      reportEl.replaceChildren(...parts.filter(Boolean) as HTMLElement[]);
      return;
    }
    if (c.partial) parts.push(partialNotice(c.partial, d.source));
    if (c.feeUnknown) parts.push(h('div', { class: 'wrap' }, h('p', { class: 'warn-line' }, icon('warn'), h('span', {}, t('totals.incomplete', { n: plural('row', c.feeUnknown) })))));

    const phone = isPhone();
    const box = h('div', { class: 'wrap ledger-box' });
    box.append(summary(book, phone));
    const notes: string[] = [];
    if (book.missingK || book.missingU) notes.push(t('totals.missing', { n: plural('row', Math.max(book.missingK, book.missingU)) }));
    const provisional = report.rows.filter((r) => r.provisionalPrice && (r.amountZec || r.feeZec)).length;
    if (provisional) notes.push(t('price.provisionalNote', { n: plural('tx', provisional) }));
    if (notes.length) box.append(h('p', { class: 'hint sum-notes' }, notes.join(' ')));
    box.append(h('div', { class: 'scroll-wrap' },
      h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': t(phone ? 'table.ariaPhone' : 'table.aria') },
        ledgerTable(book, phone, sample))));
    if (phone) box.append(h('p', { class: 'scroll-hint' }, t('res.scrollHint')));
    parts.push(box);
    if (book.pending.length) parts.push(pendingBlock(book.pending, phone));
    parts.push(h('div', { class: 'wrap after' }, taxStatement(report.rows, grouping, sample, (value) => {
      grouping = value;
      paintReport();
      reportEl?.querySelector<HTMLButtonElement>('.tax-switch [aria-pressed="true"]')?.focus({ preventScroll: true });
    })));
    parts.push(months(report));
    reportEl.replaceChildren(...parts.filter(Boolean) as HTMLElement[]);
    if (focusTxid) reportEl.querySelector<HTMLElement>(`select[data-txid="${CSS.escape(focusTxid)}"]`)?.focus();
  }

  function partialNotice(n: number, source: Source) {
    return h('div', { class: 'wrap' }, h('div', { class: 'notice grid', role: 'status' },
      h('h2', { class: 'k h3' }, t('part.title', { n })),
      h('div', { class: 'v' },
        h('p', {}, t('part.text')),
        h('p', { class: 'todo' }, h('b', {}, t('todo')), ' ', t(source === 'import' ? 'part.doImport' : 'part.do'))),
      h('div', { class: 'a' }, source === 'import'
        ? h('button', { type: 'button', class: 'btn', onclick: () => fileInput.click() }, t('empty.actionImport'))
        : h('button', { type: 'button', class: 'btn', onclick: newScan }, t('part.action'))),
    ));
  }

  function exportCsv(d: Data) {
    const report = periodReport(d);
    const day = new Date().toISOString().slice(0, 10);
    const name = d.source === 'sample' ? 'zcash-ledger-SAMPLE.csv' : `zcash-ledger-${day}.csv`;
    download(name, toCsv(report, d.network), 'text/csv;charset=utf-8');
    say(t('csv.done', { file: name }));
  }

  // ---------- summary above the table: the same signed figures as the tfoot ----------
  function summary(b: Book, phone: boolean) {
    const terms: [keyof Book['totals'] | 'bal', Key][] = [['in', 'income'], ['out', 'expense'], ['fee', 'sum.fees'], ['bal', 'sum.bal']];
    const val = (k: keyof Book['totals'] | 'bal'): Sum => (k === 'bal' ? b.net : b.totals[k]);
    const cls = (k: string) => (k === 'in' ? 'inc' : k === 'out' ? 'out' : '');
    const cur: ('z' | 'k' | 'u')[] = ['z', ...fiatOrder()];
    const fig = (k: keyof Book['totals'] | 'bal', c: 'z' | 'k' | 'u') => {
      const v = val(k)[c];
      return h('span', { class: `v ${c} ${k === 'bal' ? 'b' : cls(k)}`, 'data-sum': `${k}:${c}` },
        c === 'z' ? zecNode(v) : minorNode(v), h('span', { class: 'u' }, NBSP + unit(c)));
    };
    const s = h('div', { class: `sum ${phone ? 'ph' : 'dk'}`, role: 'group', 'aria-label': t('sum.aria') });
    if (!phone) {
      // CSSOM, not a style attribute: the CSP has no 'unsafe-inline' for styles.
      s.style.gridTemplateColumns = terms.map((_, i) => (i === terms.length - 1 ? 'auto auto auto' : 'auto auto')).join(' ');
      cur.forEach((c, ci) => terms.forEach(([k, label], ti) => {
        if (ti === terms.length - 1) s.append(h('span', { class: 'eqs', 'aria-hidden': 'true' }, ci ? '' : '='));
        s.append(h('span', { class: `lab${k === 'bal' ? ' b' : ''}` }, ci ? '' : t(label)), fig(k, c));
      }));
    } else {
      for (const [k, label] of terms) {
        s.append(h('div', { class: `term${k === 'bal' ? ' bal' : ''}` },
          h('span', { class: 'lab' }, t(label)), fig(k, 'z'),
          h('span', { class: 'fx' }, fig(k, cur[1]), h('span', { class: 'sep' }, ' · '), fig(k, cur[2]))));
      }
    }
    return s;
  }

  // ---------- the ledger table ----------
  type Col = 'date' | 'type' | 'memo' | 'pool' | 'z' | 'k' | 'u' | 'txid';
  function columns(phone: boolean): Col[] {
    const [f1, f2] = fiatOrder();
    // desk reads like a journal (description before amounts); phone puts Date+type, ZEC and the first fiat first
    return phone ? ['date', 'z', f1, f2, 'memo', 'pool', 'txid'] : ['date', 'type', 'memo', 'pool', 'z', f1, f2, 'txid'];
  }
  const HEAD: Record<Col, Key> = {
    date: 'col.date', type: 'col.type', memo: 'col.memoShort', pool: 'col.pool',
    z: 'col.zec', k: 'col.kzt', u: 'col.usdShort', txid: 'col.txid',
  };

  function ledgerTable(b: Book, phone: boolean, sample: boolean) {
    const cols = columns(phone);
    const anyPartial = b.lines.some((l) => l.partial);
    const table = h('table', { class: `led ${phone ? 'phone' : 'desk'}${anyPartial ? ' has-part' : ''}` },
      h('caption', { class: 'sr' }, t('journal.title')),
      h('colgroup', {}, ...cols.map((c) => h('col', { class: `c-${c}` }))),
      h('thead', {}, h('tr', {}, ...cols.map((c) =>
        h('th', { scope: 'col', class: `h-${c}${['z', 'k', 'u'].includes(c) ? ' r' : ''}` }, t(HEAD[c]))))),
    );
    const tb = h('tbody', {});
    // Newest first on screen; CSV keeps the ledger order (oldest first) and the running balance column.
    for (const l of [...b.lines].reverse()) {
      tb.append(txRow(l, cols, phone));
      const hasCalc = sample && l.row.txid === HERO.txid && l.row.category === 'expense';
      if (hasCalc && phone) {
        tb.append(h('tr', { class: 'discrow' }, h('td', { colspan: String(cols.length) }, h('div', { class: 'pin' }, discBtn()))));
      }
      if (l.fee || l.feeUnknown) tb.append(feeRow(l, cols, phone));
      if (hasCalc) tb.append(calcRow(l, cols, phone));
    }
    table.append(tb, tfoot(b, cols, phone));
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

  const numTd = (c: Col, m: Money, grp: string | null, cls: string) => {
    const v = c === 'z' ? m.z : c === 'k' ? m.k : m.u;
    return h('td', { class: `r z c-${c} ${cls}`, 'data-col': c, 'data-grp': grp ?? undefined },
      v == null ? h('span', { 'aria-label': t('row.noRate') }, '—') : c === 'z' ? zecNode(v) : minorNode(v));
  };

  function typeControl(row: PricedRow) {
    const select = h('select', {
      'aria-label': t('row.typeAria'), 'data-txid': row.txid,
      class: `tag cat-${row.category}${row.category === 'transfer' ? ' hlz' : ''}`,
    }, ...(Object.keys(CATEGORY_KEY) as Category[]).map((c) =>
      h('option', { value: c, selected: c === row.category }, t(CATEGORY_KEY[c]))));
    select.addEventListener('change', () => {
      if (!data) return;
      data.overrides[row.txid] = select.value as Category;
      paintReport(row.txid);
    });
    return select;
  }

  function txRow(l: BookLine, cols: Col[], phone: boolean) {
    const r = l.row;
    const L = lang();
    const internal = l.grp === null;
    const dateText = r.date ? dayText(r.date, L) : t('row.noDate');
    const typeBox = h('span', { class: 'type' }, typeControl(r),
      l.partial ? h('span', { class: 'small part-note' }, t('row.partial')) : null,
      r.provisionalPrice ? h('span', { class: 'small muted' }, t('price.provisional')) : null);
    const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {};
    if (phone) cells.date = h('td', { class: 'c-date' }, h('span', { class: 'num d' }, dateText), typeBox);
    else {
      cells.date = h('td', { class: 'c-date num' }, dateText);
      cells.type = h('td', { class: 'c-type' }, typeBox);
    }
    const memo = h('td', { class: `c-memo memo${internal ? ' muted' : ''}` });
    if (l.partial && !r.memo) memo.append(h('span', { class: 'blk unk' }, t('row.memoUnknown')));
    else {
      memo.append(memoNode(r.memo));
      if (l.partial) memo.append(h('span', { class: 'blk unk small' }, t('row.memoUnknown')));
    }
    if (internal && !phone) memo.append(h('span', { class: 'blk small muted' }, t('row.intNote')));
    const sample = data?.source === 'sample';
    if (!phone && sample && r.txid === HERO.txid && r.category === 'expense') memo.append(' ', discBtn());
    cells.memo = memo;
    cells.pool = h('td', { class: 'c-pool' }, h('span', { class: 'pool nw' }, poolName(r.pool)));
    cells.txid = h('td', { class: 'c-txid' }, txidNode(r.txid));
    const cls = internal ? 'muted-n' : l.grp === 'in' ? 'inc' : 'out';
    if (internal) {
      cells.z = h('td', { class: 'r z c-z muted-n' }, zecNode(l.v.z, 'none'));
      cells.k = h('td', { class: 'r c-k muted' }, h('span', { 'aria-label': t('row.excluded') }, '—'));
      cells.u = h('td', { class: 'r c-u muted' }, h('span', { 'aria-label': t('row.excluded') }, '—'));
    } else {
      for (const c of ['z', 'k', 'u'] as const) cells[c] = numTd(c, l.v, l.v.z !== 0n ? l.grp : null, cls);
    }
    return cellsRow(cols, cells, `tx${internal ? ' int' : ''}${l.partial ? ' part' : ''}`);
  }

  function feeRow(l: BookLine, cols: Col[], phone: boolean) {
    const labelCol: Col = phone ? 'date' : 'memo';
    const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {};
    if (l.fee) {
      cells[labelCol] = h('td', { class: `c-${labelCol} lbl` }, t(phone ? 'row.feeShort' : 'row.fee'));
      for (const c of ['z', 'k', 'u'] as const) cells[c] = numTd(c, l.fee, 'fee', '');
    } else {
      cells[labelCol] = h('td', { class: `c-${labelCol} lbl warn-text` }, phone ? `${t('row.feeShort')}: ?` : t('row.feeUnknownLong'));
      for (const c of ['z', 'k', 'u'] as const) cells[c] = h('td', { class: `r z c-${c} muted` }, '—');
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
    const rate = t('calc.rate', {
      date: dayText(r.date, L),
      usd: r.priceUsd != null ? `${priceText(r.priceUsd, L)}${NBSP}${unit('u')}` : '—',
      kzt: r.priceKzt != null ? `${priceText(r.priceKzt, L)}${NBSP}${unit('k')}` : '—',
    });
    tr.append(h('td', { colspan: String(span) }, h('div', { class: 'calc-in' },
      line('hero.spent', -HERO.spent),
      line('hero.change', HERO_CHANGE, 'chg', true),
      line('hero.out', -HERO_OUT, 's'),
      line('hero.fee', -HERO.fee),
      line('hero.exp', -HERO.expense, 'res out'),
      h('p', { class: 'say' }, t('calc.say', { out: zecText(-HERO_OUT, L), exp: zecText(-HERO.expense, L), fee: zecText(-HERO.fee, L) })),
      h('p', { class: 'say muted' }, rate, ' ', txidNode(r.txid)),
    )));
    for (let i = lead + span; i < cols.length; i++) tr.append(h('td', {}));
    return tr;
  }

  function tfoot(b: Book, cols: Col[], phone: boolean) {
    const tf = h('tfoot', {});
    const nPartial = b.lines.filter((l) => l.partial).length;
    const lines: [keyof Book['totals'] | 'bal', Key, string][] = [
      ['in', 'income', t('foot.inNote')], ['out', 'expense', t('foot.outNote')], ['fee', 'sum.fees', t('foot.feeNote')],
      ['bal', 'foot.bal', [t('foot.balNote'),
        nPartial ? t('foot.balPartial', { n: nPartial }) : '',
        b.counts.feeUnknown ? `${t('row.feeUnknown')}: ${b.counts.feeUnknown}` : ''].filter(Boolean).join('; ')],
    ];
    lines.forEach(([k, label, note], i) => {
      const v = k === 'bal' ? b.net : b.totals[k];
      const vc = k === 'in' ? 'inc' : k === 'out' ? 'out' : '';
      const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {
        date: h('td', { class: 'c-date lab', colspan: phone ? undefined : '2' }, t(label)),
        memo: h('td', { class: 'c-memo ex' }, note),
      };
      if (!phone) cells.type = null;
      for (const c of ['z', 'k', 'u'] as const) {
        cells[c] = h('td', { class: `r z tot ${vc}`, 'data-tot': `${k}:${c}` }, c === 'z' ? zecNode(v.z) : minorNode(v[c]));
      }
      tf.append(cellsRow(cols, cells, k === 'bal' ? 'bal' : i === 0 ? 'first' : ''));
    });
    return tf;
  }

  function pendingBlock(lines: BookLine[], phone: boolean) {
    const cols = columns(phone);
    const L = lang();
    const tb = h('tbody', {});
    for (const l of lines) {
      const r = l.row;
      const tag = h('span', { class: 'type' }, h('span', { class: 'tag muted' }, t(CATEGORY_KEY[r.category])), h('span', { class: 'small muted' }, t('row.pending')));
      const cells: Partial<Record<Col, HTMLTableCellElement | null>> = {
        date: phone ? h('td', { class: 'c-date' }, h('span', { class: 'num d' }, r.date ? dayText(r.date, L) : '—'), tag)
          : h('td', { class: 'c-date num' }, r.date ? dayText(r.date, L) : '—'),
        type: h('td', { class: 'c-type' }, tag),
        memo: h('td', { class: 'c-memo memo muted' }, r.memo ? h('span', { class: 'blk' }, r.memo) : null, h('span', { class: 'blk' }, t('pend.note'))),
        pool: h('td', { class: 'c-pool' }, h('span', { class: 'pool' }, poolName(r.pool))),
        z: h('td', { class: 'r z c-z muted-n' }, zecNode(l.v.z, l.grp ? 'always' : 'none')),
        k: h('td', { class: 'r c-k muted' }, h('span', { 'aria-label': t('row.excluded') }, '—')),
        u: h('td', { class: 'r c-u muted' }, h('span', { 'aria-label': t('row.excluded') }, '—')),
        txid: h('td', { class: 'c-txid' }, txidNode(r.txid)),
      };
      tb.append(cellsRow(cols, cells, 'tx'));
    }
    return h('section', { class: 'wrap after', 'aria-labelledby': 'h-pend' },
      h('h2', { class: 'k', id: 'h-pend' }, t('pend.title')),
      h('div', { class: 'scroll-wrap' }, h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-labelledby': 'h-pend' },
        h('table', { class: `led pendt ${phone ? 'phone' : 'desk'}` },
          h('colgroup', {}, ...cols.map((c) => h('col', { class: `c-${c}` }))),
          h('thead', { class: 'sr' }, h('tr', {}, ...cols.map((c) => h('th', { scope: 'col' }, t(HEAD[c]))))),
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
        void navigator.clipboard?.writeText(txid).then(() => say(t('row.copied')), () => { /* clipboard blocked */ });
      },
    }, icon('copy'));
    return h('span', { class: 'txid' }, h('span', { title: txid }, short), copy);
  }

  function memoNode(memo: string): Node {
    if (!memo) return h('span', { class: 'muted' }, t('row.noMemo'));
    if (memo.length <= 60) return document.createTextNode(memo);
    const short = `${memo.slice(0, 60)}…`;
    const btn = h('button', { type: 'button', class: 'memo-toggle', 'aria-expanded': 'false' }, short);
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? memo : short;
    });
    return btn;
  }

  function months(r: PricedReport) {
    if (!r.byMonth.length) return null;
    const [f1, f2] = fiatOrder();
    const fiat = (k: number, u: number) => {
      const pair = { k: fmtKzt(k), u: fmtUsd(u) };
      return h('span', { class: 'fiat-pair' }, h('span', {}, pair[f1]), h('span', { class: 'muted' }, pair[f2]));
    };
    const cols: Key[] = ['col.month', 'col.incomeZec', 'col.incomeFiat', 'col.expenseZec', 'col.expenseFiat', 'col.feesZec'];
    return h('section', { class: 'wrap after months', 'aria-labelledby': 'months-title' },
      h('h2', { class: 'k', id: 'months-title' }, t('months.title')),
      h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-labelledby': 'months-title' },
        h('table', { class: 'plain' },
          h('thead', {}, h('tr', {}, ...cols.map((c, i) => h('th', { scope: 'col', class: i ? 'r' : '' }, t(c))))),
          h('tbody', {}, ...r.byMonth.map((m) => h('tr', {},
            h('th', { scope: 'row' }, fmtMonth(m.month)),
            h('td', { class: 'r' }, fmtZec(m.incomeZec)),
            h('td', { class: 'r' }, fiat(m.incomeKzt, m.incomeUsd)),
            h('td', { class: 'r' }, fmtZec(m.expenseZec)),
            h('td', { class: 'r' }, fiat(m.expenseKzt, m.expenseUsd)),
            h('td', { class: 'r' }, fmtZec(m.feesZec)),
          ))),
        ),
      ),
    );
  }

  setLang(getLang());
  render();
}
