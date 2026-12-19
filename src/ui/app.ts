import { getScanner } from '../chain';
import { ImportScanner, TransactionError } from '../chain/import';
import { SAMPLE_PRICES } from '../chain/mock';
import { ledgerSheet, toCsv } from '../ledger/csv';
import { toXlsx } from '../ledger/xlsx';
import { CURRENCIES, FIAT, fetchDailyPrices, fetchFxRates, USD_FX, withFx, type DailyPrices } from '../ledger/prices';
import { getCurrency, setCurrency } from './currency';
import { buildReport, utcDate, type PricedReport, type PricedRow } from '../ledger/report';
import type { Grouping } from '../ledger/tax';
import type {
  Category, Currency, Network, PriceTable, RawTx, ScanProgress, Scanner,
} from '../types';
import { download, downloadFx, h, icon, reducedMotion } from './dom';
import { currencyMenu } from './currency-menu';
import { birthdayHelp } from './birthday-help';
import {
  fmtDate, fmtFiat, fmtInt, fmtMonth, fmtUsd, fmtZec, getLang, LANG_LABEL, LANGS, plural, setLang, t,
  type Key, type Lang,
} from './i18n';
import { taxStatement } from './tax';
import {
  checkBirthday, checkKey, classifyError, estimateTime, looksLikeSeed, MIN_BIRTHDAY, scrub,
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
  /** Re-categorisations, in memory only: they contain txids, so never in localStorage. */
  overrides: Record<string, Category>;
}

interface Failure { kind: FailKind; detail: string; keyErased: boolean; invalidRow?: TransactionError }
interface FieldError { key: Key; vars?: Record<string, string | number> }

const CATEGORY_KEY: Record<Category, Key> = { income: 'income', expense: 'expense', transfer: 'transfer.short' };
const CATEGORY_SIGN: Record<Category, string> = { income: '+', expense: '−', transfer: '⇄' };
const POOL_NAME: Record<RawTx['pool'], string | Key> = {
  orchard: 'Orchard', sapling: 'Sapling', transparent: 'Transparent', ironwood: 'Ironwood',
  mixed: 'pool.mixed', unknown: 'pool.unknown',
};

/** WebKit/Blink mask a text field with dots without making it a password (no "save password" prompt). */
const CAN_MASK = typeof CSS !== 'undefined' && CSS.supports('-webkit-text-security', 'disc');

export function mountApp(root: HTMLElement) {
  // ---------- state ----------
  let view: View = 'form';
  let data: Data | null = null;
  let failure: Failure | null = null;
  let busy: { pct: number | null; message: string } | null = null;
  let runId = 0;
  let lastSource: Source = 'webzjs';
  let keyVisible = false;
  let keyErasedAfterScan = false;
  const filter = { from: '', to: '' };
  let grouping: Grouping = 'month';
  const errors: { key?: FieldError; bd?: FieldError } = {};

  // ---------- persistent form controls (keep their values across re-renders) ----------
  const keyInput = h('input', {
    id: 'ufvk', name: 'zl-viewing-key', type: CAN_MASK ? 'text' : 'password',
    class: CAN_MASK ? 'masked mono' : 'mono',
    autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
    'data-1p-ignore': 'true', 'data-lpignore': 'true', 'data-form-type': 'other',
    'aria-describedby': 'ufvk-hint ufvk-error',
  });
  const bdInput = h('input', {
    id: 'birthday', name: 'zl-birthday', type: 'text', inputmode: 'numeric', autocomplete: 'off',
    placeholder: '', 'aria-describedby': 'birthday-hint birthday-est birthday-error',
  });
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', tabindex: '-1', 'aria-hidden': 'true' });
  const toast = h('p', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  let toastTimer = 0;

  // Elements rebuilt by render(); kept here so small updates do not need a full render.
  let keyErrorEl: HTMLElement | null = null;
  let bdErrorEl: HTMLElement | null = null;
  let bdEstEl: HTMLElement | null = null;
  let forgetBtn: HTMLButtonElement | null = null;
  let scanBtn: HTMLButtonElement | null = null;
  let progressEl: HTMLElement | null = null;
  let reportEl: HTMLElement | null = null;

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
    input.closest('.control')?.classList.toggle('invalid', !!err);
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
  // Moving straight to "Scan" validates on submit: an error shown on blur would push the button
  // down under the pointer and swallow the click.
  const toScan = (e: FocusEvent) => !!scanBtn && e.relatedTarget === scanBtn;
  keyInput.addEventListener('blur', (e) => { if (keyPresent() && !toScan(e)) validateKey(); });
  bdInput.addEventListener('input', () => {
    if (errors.bd) { errors.bd = undefined; showFieldError('bd'); }
    updateEstimate();
  });
  // No key yet: check against testnet, whose heights are higher, so a testnet birthday is not called "future".
  bdInput.addEventListener('blur', (e) => {
    if (bdInput.value.trim() && !toScan(e)) validateBirthday(keyPresent() ? keyNetwork() : 'test');
  });
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (f) void run('import', f);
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

    busy = { pct: null, message: '' };
    render();
    progressEl?.scrollIntoView({ block: 'nearest' });
    const onProgress = (p: ScanProgress) => {
      if (id !== runId || !busy) return;
      busy = { pct: p.ratio != null ? Math.round(p.ratio * 100) : null, message: progressText(p, source) };
      paintProgress();
    };

    try {
      const txs = await scanner.scan({ ufvk, birthdayHeight, network }, onProgress);
      ufvk = '';
      if (id !== runId) return; // cancelled meanwhile
      if (source === 'webzjs') { eraseKey(); keyErasedAfterScan = true; } else keyErasedAfterScan = false;

      let prices: DailyPrices = {};
      if (source === 'sample') {
        prices = await samplePrices();
        for (const tx of txs) tx.complete ??= true;
      } else {
        if (txs.some(x => x.timestamp != null)) {
          onProgress({ stage: 'reading', message: t('progress.prices') });
          const [usdKzt, fx] = await Promise.all([fetchDailyPrices(), fetchFxRates()]);
          prices = withFx(usdKzt, fx);
        }
      }
      if (id !== runId) return;
      data = { txs, prices, network, source, fileName: file?.name, overrides: {} };
      filter.from = '';
      filter.to = '';
      busy = null;
      view = 'results';
      render();
      document.getElementById('results-title')?.focus();
    } catch (e) {
      ufvk = '';
      if (id !== runId) return;
      const raw = e instanceof Error ? e.message : String(e);
      const kind = source === 'import' ? 'import' : classifyError(raw);
      // Only our validator produces safe field-level details. A wallet error can echo a key.
      const detail = e instanceof TransactionError ? scrub(e.message) : '';
      const erased = source === 'webzjs';
      if (erased) eraseKey();
      failure = { kind, detail, keyErased: erased, invalidRow: e instanceof TransactionError ? e : undefined };
      busy = null;
      view = 'form';
      render();
      document.getElementById('fail-title')?.focus();
    }
  }

  function cancel() {
    runId++; // results of the running scan are ignored from now on
    busy = null;
    if (lastSource === 'webzjs') {
      // WebZjs sync() cannot be interrupted: it runs in WASM worker threads until it ends.
      // Reloading the page is the only way to stop those threads and their downloads.
      // Nothing is lost: the key is erased on cancel anyway and nothing is cached.
      eraseKey();
      try { sessionStorage.setItem(CANCEL_FLAG, '1'); } catch { /* storage disabled: no message */ }
      location.reload();
      return;
    }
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
    toast.textContent = '';
    errors.key = errors.bd = undefined;
    data = null;
    view = 'form';
    failure = null;
    render();
    keyInput.focus();
  }

  function editBirthday() {
    newScan();
    bdInput.focus();
    bdInput.select();
  }

  // ---------- render ----------
  function render() {
    keyErrorEl = bdErrorEl = bdEstEl = null;
    forgetBtn = scanBtn = null;
    progressEl = reportEl = null;
    root.replaceChildren(
      header(),
      h('main', { id: 'main' },
        ...(view === 'results' && data ? resultsView(data) : formView()),
      ),
      footer(),
      toast,
      fileInput,
    );
  }

  function header() {
    const switcher = h('div', { class: 'lang', role: 'group', 'aria-label': t('lang.label') },
      ...LANGS.map((l: Lang) => h('button', {
        type: 'button', class: 'lang-btn', lang: l, 'aria-pressed': String(l === getLang()),
        onclick: () => { if (l !== getLang()) { toast.textContent = ''; setLang(l); render(); } },
      }, LANG_LABEL[l])));
    return h('header', { class: 'top' },
      h('div', { class: 'brand' },
        h('img', { class: 'logo', src: '/logo.svg', alt: '', width: '48', height: '48' }),
        h('div', {}, h('h1', {}, 'Zcash Ledger'), h('p', {}, t('brand.tagline'))),
      ),
      switcher,
    );
  }

  function footer() {
    return h('footer', { class: 'foot' },
      h('p', {},
        h('a', { href: REPO_URL, rel: 'noopener noreferrer' }, t('foot.source')),
        COMMIT ? ` · ${t('foot.commit', { sha: COMMIT.slice(0, 7) })}` : '',
        ' · ', t('foot.local'),
      ),
    );
  }

  function formView(): HTMLElement[] {
    keyErrorEl = h('p', { id: 'ufvk-error', class: 'field-error', role: 'alert', hidden: true });
    bdErrorEl = h('p', { id: 'birthday-error', class: 'field-error', role: 'alert', hidden: true });
    bdEstEl = h('p', { id: 'birthday-est', class: 'hint estimate', hidden: true });
    keyInput.placeholder = t('key.placeholder');
    keyInput.disabled = bdInput.disabled = !!busy;

    const eye = h('button', {
      type: 'button', class: 'eye', 'aria-controls': 'ufvk', 'aria-pressed': String(keyVisible),
      // One stable name plus aria-pressed: screen readers say "Show the key, pressed" once, not twice.
      'aria-label': t('key.showAria'),
      onclick: () => {
        keyVisible = !keyVisible;
        applyKeyMask();
        eye.replaceChildren(icon(keyVisible ? 'eyeOff' : 'eye'), h('span', {}, t(keyVisible ? 'key.hide' : 'key.show')));
        eye.setAttribute('aria-pressed', String(keyVisible));
      },
    }, icon(keyVisible ? 'eyeOff' : 'eye'), h('span', {}, t(keyVisible ? 'key.hide' : 'key.show')));
    applyKeyMask();

    forgetBtn = h('button', { type: 'button', class: 'danger', onclick: forget, hidden: !keyPresent() }, t('forget.button'));
    scanBtn = h('button', { type: 'submit', class: 'primary', disabled: !!busy },
      busy ? (busy.pct != null && lastSource === 'webzjs' ? t('scan.busyPct', { pct: busy.pct }) : t('scan.busy')) : t('scan.button'));

    const form = h('form', { class: 'card key-form', novalidate: true, autocomplete: 'off', 'aria-labelledby': 'intro-title' },
      // Key
      h('div', { class: 'field' },
        h('div', { class: 'label-row' },
          h('label', { for: 'ufvk' }, t('key.label')),
          forgetBtn,
        ),
        h('div', { class: 'control key-box' }, keyInput, eye),
        h('p', { id: 'ufvk-hint', class: 'hint' }, t('key.hint')),
        keyErrorEl,
        h('details', { class: 'more' }, h('summary', {}, t('key.what')), h('p', {}, t('key.whatText'))),
        privacyBlock(),
      ),
      // Birthday
      h('div', { class: 'field' },
        h('label', { for: 'birthday' }, t('birthday.label')),
        h('div', { class: 'control' }, bdInput),
        h('p', { id: 'birthday-hint', class: 'hint' }, t('birthday.hint')),
        bdEstEl,
        bdErrorEl,
        birthdayHelp(() => (keyPresent() ? keyNetwork() : 'main'), (height) => {
          bdInput.value = String(height);
          if (errors.bd) { errors.bd = undefined; showFieldError('bd'); }
          updateEstimate();
          bdInput.focus();
        }),
      ),
      // Actions: secondary left, primary right (B4); on phones primary on top (CSS).
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'secondary', disabled: !!busy, onclick: () => void run('sample') }, t('sample.button')),
        scanBtn,
      ),
      h('div', { class: 'alt-source' },
        h('button', { type: 'button', class: 'text', disabled: !!busy, onclick: () => fileInput.click() }, t('import.button')),
        h('span', { class: 'hint' }, t('import.hint')),
      ),
    );
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });

    // While scanning or after a failure, that card goes first so it is visible without scrolling (A3, E1).
    const intro = h('section', { class: 'intro', hidden: !!(busy || failure) },
      h('p', { class: 'eyebrow' }, h('img', { src: '/logo.svg', alt: '', width: '20', height: '20' }), t('intro.eyebrow')),
      h('h2', { id: 'intro-title' }, t('intro.title')),
      h('p', {}, t('intro.lead')),
      h('ul', { class: 'chips', 'aria-label': 'Zcash' },
        ...['Orchard', 'Sapling', t('intro.chip.ufvk'), t('intro.chip.any')].map((c) => h('li', {}, c))),
    );
    const out: HTMLElement[] = [intro];
    if (busy) out.push(progressCard());
    else if (failure) out.push(failureCard(failure));
    out.push(form);

    // Restore field errors after a re-render (e.g. language switch).
    queueMicrotask(() => { showFieldError('key'); showFieldError('bd'); updateEstimate(); });
    return out;
  }

  function privacyBlock() {
    const box = (title: Key, text: Key, cls: string) =>
      h('div', { class: `flow-box ${cls}` }, h('strong', {}, t(title)), h('span', {}, t(text)));
    return h('div', { class: 'privacy' },
      h('p', { class: 'privacy-line' }, h('strong', {}, t('privacy.line'))),
      h('details', { class: 'more' },
        h('summary', {}, t('privacy.how')),
        h('div', { class: 'flow' },
          box('privacy.browser', 'privacy.browserText', 'local'),
          h('span', { class: 'flow-arrow', 'aria-hidden': 'true' }, '⇄'),
          h('div', { class: 'flow-col' },
            box('privacy.server', 'privacy.serverText', 'remote'),
            box('privacy.prices', 'privacy.pricesText', 'remote'),
          ),
        ),
        h('p', {}, h('a', { href: `${REPO_URL}#readme`, rel: 'noopener noreferrer' }, t('privacy.more'))),
      ),
    );
  }

  function progressCard() {
    const fill = h('div', { class: 'bar-fill' });
    const bar = h('div', {
      class: 'bar', role: 'progressbar', 'aria-label': t('progress.title'),
      'aria-valuemin': '0', 'aria-valuemax': '100',
    }, fill);
    const msg = h('p', { class: 'progress-msg', role: 'status', 'aria-live': 'polite' });
    progressEl = h('section', { class: 'card progress', 'aria-labelledby': 'progress-title' },
      h('h2', { id: 'progress-title' }, t('progress.title')),
      bar,
      msg,
      lastSource === 'webzjs' ? h('p', { class: 'hint' }, t('progress.long')) : null,
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'secondary', onclick: cancel }, t('progress.cancel'))),
    );
    paintProgress();
    return progressEl;
  }

  function paintProgress() {
    if (!busy) return;
    if (scanBtn) {
      scanBtn.textContent = busy.pct != null && lastSource === 'webzjs'
        ? t('scan.busyPct', { pct: busy.pct }) : t('scan.busy');
    }
    if (!progressEl) return;
    const bar = progressEl.querySelector<HTMLElement>('.bar')!;
    const fill = progressEl.querySelector<HTMLElement>('.bar-fill')!;
    const msg = progressEl.querySelector<HTMLElement>('.progress-msg')!;
    if (busy.pct != null) {
      bar.classList.remove('indeterminate');
      bar.setAttribute('aria-valuenow', String(busy.pct));
      fill.style.width = `${busy.pct}%`;
    } else {
      bar.classList.add('indeterminate');
      bar.removeAttribute('aria-valuenow');
      fill.style.width = '';
    }
    msg.textContent = busy.pct != null ? `${busy.message} · ${busy.pct}%` : busy.message;
  }

  function failureCard(f: Failure) {
    return h('section', { class: 'card failure', role: 'alert', 'aria-labelledby': 'fail-title' },
      h('h2', { id: 'fail-title', tabindex: '-1' }, icon('warn'), h('span', {}, t(`fail.title.${f.kind}` as Key))),
      h('p', {}, f.invalidRow ? t('err.row', { row: f.invalidRow.row, field: f.invalidRow.field })
        : t(`fail.do.${f.kind}` as Key)),
      f.keyErased ? h('p', { class: 'hint' }, t('fail.keyErased')) : null,
      f.detail ? h('details', { class: 'more' }, h('summary', {}, t('fail.details')), h('pre', { class: 'mono' }, f.detail)) : null,
      h('div', { class: 'form-actions' },
        f.kind === 'birthday' ? h('button', {
          type: 'button', class: 'secondary', onclick: () => { bdInput.focus(); bdInput.select(); },
        }, t('empty.action')) : null,
        f.kind === 'birthday' ? null : h('button', {
          type: 'button', class: 'secondary',
          onclick: () => {
            if (lastSource === 'webzjs') submit();
            else if (lastSource === 'import') fileInput.click();
            else void run('sample');
          },
        }, t('fail.retry'))),
    );
  }

  // ---------- results ----------
  function resultsView(d: Data): HTMLElement[] {
    const sourceText = d.source === 'sample' ? t('res.source.sample')
      : d.source === 'import' ? t('res.source.import', { file: d.fileName ?? 'JSON' })
        : t('res.source.webzjs', { net: t(d.network === 'main' ? 'net.main' : 'net.test') });
    forgetBtn = h('button', { type: 'button', class: 'danger', onclick: forget, hidden: !keyPresent() }, t('forget.button'));

    // Dates can only fall between the first transaction (or Zcash launch) and today.
    const dates = d.txs.filter((x) => x.timestamp != null).map((x) => utcDate(x.timestamp as number)).sort();
    const today = new Date().toISOString().slice(0, 10);
    const minDate = dates[0] ?? ZCASH_LAUNCH;
    const maxDate = dates.length && dates[dates.length - 1] > today ? dates[dates.length - 1] : today;
    const from = h('input', { id: 'f-from', type: 'date', value: filter.from, min: minDate, max: maxDate, 'aria-label': t('filter.from') });
    const to = h('input', { id: 'f-to', type: 'date', value: filter.to, min: minDate, max: maxDate, 'aria-label': t('filter.to') });
    const clamp = (v: string) => (!v ? '' : v < minDate ? minDate : v > maxDate ? maxDate : v);
    const syncBounds = () => {
      from.max = to.value || maxDate;
      to.min = from.value || minDate;
    };
    // Quick presets, counted back from the last day we can show (today or the last transaction).
    const end = maxDate;
    const [ey, em] = end.split('-').map(Number);
    const pad = (n: number) => String(n).padStart(2, '0');
    const qStart = Math.floor((em - 1) / 3) * 3 + 1;
    const presets: [Key, string, string][] = [
      ['preset.month', `${ey}-${pad(em)}-01`, end],
      ['preset.quarter', `${ey}-${pad(qStart)}-01`, end],
      ['preset.year', `${ey}-01-01`, end],
      ['preset.all', '', ''],
    ];
    const chip = h('span', { class: 'range-chip', 'aria-live': 'polite' });
    const presetBtns = presets.map(([key, a, b]) => {
      const btn = h('button', { type: 'button', class: 'preset', 'aria-pressed': 'false' }, t(key));
      btn.addEventListener('click', () => {
        from.value = a && a < minDate ? minDate : a;
        to.value = b;
        onFilter();
      });
      return btn;
    });
    const markPreset = () => {
      // Only the first matching preset lights up (quarter and year can clamp to the same range).
      const hit = presets.findIndex(([, a, b]) => from.value === (a && a < minDate ? minDate : a) && to.value === b);
      presetBtns.forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === hit)));
      chip.textContent = from.value || to.value
        ? `${from.value ? fmtDate(from.value) : '…'} – ${to.value ? fmtDate(to.value) : '…'}`
        : '';
      chip.hidden = !chip.textContent;
      if (!chip.hidden && !reducedMotion()) chip.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    };
    const onFilter = () => {
      filter.from = from.value; filter.to = to.value; syncBounds(); markPreset(); paintReport();
    };
    // While someone types a year, the browser reports half-typed dates (0002-10-03, 20261-…).
    // Apply only dates already in range; fix anything else when the field loses focus.
    const commit = (input: HTMLInputElement, other: HTMLInputElement, isFrom: boolean, typing: boolean) => {
      const v = input.value;
      if (typing && v && clamp(v) !== v) return;
      input.value = clamp(v);
      if (input.value && other.value && (isFrom ? input.value > other.value : input.value < other.value)) other.value = input.value;
      if (from.value !== filter.from || to.value !== filter.to) onFilter();
    };
    from.addEventListener('change', () => commit(from, to, true, document.activeElement === from));
    to.addEventListener('change', () => commit(to, from, false, document.activeElement === to));
    from.addEventListener('blur', () => commit(from, to, true, false));
    to.addEventListener('blur', () => commit(to, from, false, false));
    syncBounds();
    markPreset();

    // Reset: the two dates fly into the button and turn into a bin for a moment.
    const resetBtn = h('button', { type: 'button', class: 'text reset' },
      h('span', { class: 'reset-label' }, t('filter.reset')), icon('trash'));
    resetBtn.addEventListener('click', () => {
      const values = [from, to].filter((i) => i.value);
      const animate = values.length > 0 && !reducedMotion();
      if (animate) flyIntoBin(values, resetBtn);
      from.value = to.value = '';
      // Repaint after the dates land, so the table does not jump while they fly.
      if (animate) setTimeout(onFilter, 860); else onFilter();
    });

    reportEl = h('div', { class: 'report' });
    const out: HTMLElement[] = [
      h('div', { class: 'result-bar' },
        h('div', {},
          h('p', { class: 'source' }, sourceText),
          keyErasedAfterScan && d.source === 'webzjs' ? h('p', { class: 'hint' }, t('res.keyErased')) : null,
        ),
        h('div', { class: 'actions' },
          forgetBtn,
          h('button', { type: 'button', class: 'secondary', onclick: newScan }, t('res.new'))),
      ),
      d.source === 'sample'
        ? h('p', { class: 'banner' }, h('strong', {}, t('sample.banner')), ' ', t('sample.bannerText'))
        : h('span', { hidden: true }),
      reportEl,
    ];
    // Toolbar (filter + CSV) is built once and inserted by paintReport, so date inputs keep focus.
    toolbarEl = h('div', { class: 'toolbar' },
      h('div', { class: 'tool period', role: 'group', 'aria-labelledby': 'f-period' },
        h('span', { class: 'tool-label', id: 'f-period' }, t('filter.legend'), chip),
        h('div', { class: 'tool-row' },
          from,
          h('span', { class: 'dash', 'aria-hidden': 'true' }, '–'),
          to,
          resetBtn,
        ),
        h('div', { class: 'presets', role: 'group', 'aria-label': t('preset.label') }, ...presetBtns),
      ),
      currencyPicker(),
      h('div', { class: 'tool export', role: 'group', 'aria-labelledby': 'f-export' },
        h('span', { class: 'tool-label', id: 'f-export' }, t('export.label')),
        h('div', { class: 'tool-row' },
          downloadFx(h('button', { type: 'button', class: 'primary', onclick: () => exportCsv(d) }, t('csv.button'))),
          downloadFx(h('button', { type: 'button', class: 'primary', onclick: () => exportXlsx(d) }, t('xlsx.button'))),
        ),
        h('p', { class: 'hint' }, t('csv.warn')),
      ),
    );
    paintReport();
    return out;
  }

  let toolbarEl: HTMLElement | null = null;

  function currencyPicker() {
    const options = CURRENCIES.map((code) => ({ code, symbol: currencySymbol(code), name: currencyTitle(code) }));
    const menu = currencyMenu('f-currency', 'f-currency-label', options, getCurrency(), (code) => {
      setCurrency(code);
      paintReport();
      countUp(reportEl);
    });
    return h('div', { class: 'tool currency' },
      h('span', { class: 'tool-label', id: 'f-currency-label' }, t('cur.label')),
      h('div', { class: 'tool-row' }, menu),
      h('p', { class: 'hint' }, t('cur.hint')));
  }

  /** Report for the selected period. Balance column keeps the true running balance. */
  function periodReport(d: Data): PricedReport {
    const currency = getCurrency();
    const full = buildReport(d.txs, d.prices, d.overrides, currency);
    if (!filter.from && !filter.to) return full;
    const inRange = (date: string) => !!date && (!filter.from || date >= filter.from) && (!filter.to || date <= filter.to);
    const txs = d.txs.filter((x) => x.timestamp != null && inRange(utcDate(x.timestamp)));
    const sub = buildReport(txs, d.prices, d.overrides, currency);
    const keep = new Set(txs.map((x) => x.txid));
    return { currency, rows: full.rows.filter((r) => keep.has(r.txid)), totals: sub.totals, byMonth: sub.byMonth };
  }

  function paintReport(focusTxid?: string) {
    if (!data || !reportEl || !toolbarEl) return;
    const d = data;
    const report = periodReport(d);
    const nIncomplete = report.rows.filter(r => !r.complete).length;
    const unknownFees = report.rows.filter(r => r.missingFee).length;
    // A late birthday misses early income, so the balance dips below zero somewhere: say so.
    const negative = report.rows.some((r) => r.balanceZec < 0);
    const reversed = filter.from && filter.to && filter.from > filter.to;
    toolbarEl.querySelectorAll('button.primary').forEach((b) => b.toggleAttribute('disabled', !report.rows.length));

    if (!d.txs.length) {
      reportEl.replaceChildren(emptyState());
      return;
    }
    // No jumps: keep the toolbar where the eye is and let the height change glide.
    const el = reportEl;
    const anchor = toolbarEl.isConnected ? toolbarEl.getBoundingClientRect().top : null;
    const oldHeight = el.offsetHeight;
    el.style.minHeight = `${oldHeight}px`;
    // Re-inserting the toolbar drops focus to <body>: remember what had it and give it back.
    const focused = document.activeElement instanceof HTMLElement && toolbarEl.contains(document.activeElement)
      ? document.activeElement : null;
    el.replaceChildren(
      h('h2', { id: 'results-title', tabindex: '-1' }, t('totals.title')),
      nIncomplete ? h('p', { class: 'notice' }, icon('warn'), h('span', {}, t('totals.partial', { n: plural('row', nIncomplete) }))) : h('span', { hidden: true }),
      unknownFees ? h('p', { class: 'notice' }, icon('warn'), h('span', {}, t('totals.incomplete', { n: plural('row', unknownFees) }))) : h('span', { hidden: true }),
      d.source === 'webzjs' && d.network === 'test' ? h('p', { class: 'notice' }, icon('warn'), h('span', {}, t('warn.testnet'))) : h('span', { hidden: true }),
      negative && d.source === 'webzjs' ? h('div', { class: 'notice' }, icon('warn'), h('span', {}, t('warn.negative'), ' ',
        h('button', { type: 'button', class: 'text', onclick: editBirthday }, t('empty.action')))) : h('span', { hidden: true }),
      tiles(report),
      toolbarEl,
      report.rows.length ? taxStatement(report.rows, report.currency, grouping, d.source === 'sample', value => {
        grouping = value;
        paintReport();
        reportEl?.querySelector<HTMLButtonElement>('.tax-switch [aria-pressed="true"]')?.focus({ preventScroll: true });
      }) : h('span', { hidden: true }),
      h('h2', {}, t('journal.title')),
      report.rows.length
        ? ledgerTable(report)
        : h('div', { class: 'card empty', role: 'status' }, h('p', {}, t(reversed ? 'err.period' : 'empty.period'))),
      months(report) ?? h('span', { hidden: true }),
    );
    if (anchor != null) {
      const shift = toolbarEl.getBoundingClientRect().top - anchor;
      if (shift) window.scrollTo({ top: window.scrollY + shift, behavior: 'instant' });
    }
    settleHeight(el, oldHeight);
    if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
    if (focusTxid) reportEl.querySelector<HTMLElement>(`select[data-txid="${CSS.escape(focusTxid)}"]`)?.focus();
  }

  function emptyState() {
    return h('section', { class: 'card empty', 'aria-labelledby': 'results-title' },
      h('h2', { id: 'results-title', tabindex: '-1' }, t('empty.title')),
      h('p', {}, t('empty.why')),
      h('div', { class: 'form-actions start' },
        h('button', { type: 'button', class: 'secondary', onclick: editBirthday }, t('empty.action'))),
    );
  }

  function exportCsv(d: Data) {
    const report = periodReport(d);
    const day = new Date().toISOString().slice(0, 10);
    const name = d.source === 'sample' ? 'zcash-ledger-SAMPLE.csv' : `zcash-ledger-${day}.csv`;
    download(name, toCsv(report, d.network), 'text/csv;charset=utf-8');
    say(t('csv.done', { file: name }));
  }

  function exportXlsx(d: Data) {
    const report = periodReport(d);
    const day = new Date().toISOString().slice(0, 10);
    const name = d.source === 'sample' ? 'zcash-ledger-SAMPLE.xlsx' : `zcash-ledger-${day}.xlsx`;
    const headers = {
      date: t('xl.date'), type: t('xl.type'), amount_zec: t('xl.amountZec'), fee_zec: t('xl.feeZec'),
      price_usd: t('xl.priceUsd'), amount_usd: t('xl.amountUsd'), price_fiat: t('xl.priceFiat'),
      amount_fiat: t('xl.amountFiat'), balance_zec: t('xl.balanceZec'), fee_usd: t('xl.feeUsd'), fee_fiat: t('xl.feeFiat'), memo: t('xl.memo'), txid: t('xl.txid'), height: t('xl.height'),
      pool: t('xl.pool'), status: t('xl.status'), complete: t('xl.complete'), price_provisional: t('xl.provisional'),
    };
    const values = {
      income: t('income'), expense: t('expense'), transfer: t('transfer'), fee: t('fee'),
      confirmed: t('xl.confirmed'), pending: t('xl.pending'), yes: t('xl.yes'), no: t('xl.no'), total: t('xl.total'),
      ...Object.fromEntries(Object.entries(POOL_NAME).map(([k, v]) => [k, v.includes('.') ? t(v as Key) : v])),
    };
    download(name, toXlsx(ledgerSheet(report, { sheet: t('xl.sheet'), headers, values })),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    say(t('xlsx.done', { file: name }));
  }

  function tiles(r: PricedReport) {
    const x = r.totals;
    const tile = (label: Key, zec: number, usd: number, local: number, cls: string, sign = '') =>
      h('div', { class: `tile ${cls}` },
        h('span', { class: 'label' }, t(label)),
        h('span', { class: 'zec' }, `${sign}${fmtZec(zec)}`, h('span', { class: 'unit' }, ' ZEC')),
        h('span', { class: 'fiat local', 'data-v': String(local), 'data-cur': r.currency }, fmtFiat(local, r.currency)),
        r.currency === 'USD' ? null : h('span', { class: 'fiat' }, fmtUsd(usd)),
      );
    const cents = (n: number) => Math.round(n * 100) / 100;
    const missing = r.rows.filter(row =>
      (row.amountZec || row.feeZec) && (row.priceUsd == null || row.priceFiat == null)).length;
    const provisional = r.rows.filter(row => row.provisionalPrice && (row.amountZec || row.feeZec)).length;
    return h('div', { class: 'tiles' },
      tile('income', x.incomeZec, x.incomeUsd, x.incomeFiat, 'in', x.incomeZec ? '+' : ''),
      tile('expenses', x.expenseZec, x.expenseUsd, x.expenseFiat, 'out', x.expenseZec ? '−' : ''),
      tile('fees', x.feesZec, x.feesUsd, x.feesFiat, 'fee', x.feesZec ? '−' : ''),
      tile('net', x.netZec, cents(x.incomeUsd - x.expenseUsd - x.feesUsd), cents(x.incomeFiat - x.expenseFiat - x.feesFiat), 'net'),
      missing ? h('p', { class: 'hint span' }, t(r.currency === 'USD' ? 'totals.missingUsd' : 'totals.missing', { n: plural('tx', missing), cur: r.currency })) : null,
      provisional ? h('p', { class: 'hint span' }, t('price.provisionalNote', { n: plural('tx', provisional) })) : null,
      x.transfersCount ? h('p', { class: 'hint span' }, t('totals.transfers', { n: plural('tx', x.transfersCount) })) : null,
    );
  }

  function ledgerTable(r: PricedReport) {
    const cols: [Key, string][] = [
      ['col.date', ''], ['col.type', ''], ['col.amount', 'num'], ['col.fiat', 'num'], ['col.fee', 'num'],
      ['col.balance', 'num'], ['col.memo', ''], ['col.txid', ''],
    ];
    const cur = fiatLabel(r.currency);
    const head = h('tr', {}, ...cols.map(([k, cls]) => h('th', { scope: 'col', class: cls }, t(k, { cur }))));
    const body = h('tbody', {});
    // Newest first on screen; CSV keeps the ledger order (oldest first) and the running balance column.
    for (const row of [...r.rows].reverse()) body.append(ledgerRow(row, r.currency));

    const x = r.totals;
    const foot = h('tr', {},
      h('th', { scope: 'row', colspan: '2' }, t('total.row')),
      h('td', { class: 'num mono' }, fmtZec(x.incomeZec - x.expenseZec, true)),
      h('td', { class: 'num' }, fiatCell(Math.round((x.incomeFiat - x.expenseFiat) * 100) / 100, Math.round((x.incomeUsd - x.expenseUsd) * 100) / 100, r.currency)),
      h('td', { class: 'num mono' }, fmtZec(x.feesZec)),
      h('td', { class: 'num mono' }, fmtZec(x.netZec)),
      h('td', { colspan: '2' }),
    );
    return h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': t('journal.title') },
      h('table', { class: 'ledger' }, h('thead', {}, head), body, h('tfoot', {}, foot)));
  }

  function ledgerRow(row: PricedRow, currency: Currency) {
    const select = h('select', { 'aria-label': t('row.typeAria'), 'data-txid': row.txid, class: `cat cat-${row.category}` },
      ...(Object.keys(CATEGORY_KEY) as Category[]).map((c) =>
        h('option', { value: c, selected: c === row.category }, `${CATEGORY_SIGN[c]} ${t(CATEGORY_KEY[c])}`)),
    );
    select.addEventListener('change', () => {
      if (!data) return;
      data.overrides[row.txid] = select.value as Category;
      paintReport(row.txid);
    });

    const poolName = POOL_NAME[row.pool];
    const short = row.txid.length > 12 ? `${row.txid.slice(0, 4)}…${row.txid.slice(-4)}` : row.txid;
    const copy = h('button', {
      type: 'button', class: 'icon-btn', 'aria-label': `${t('row.copy')} ${short}`, title: t('row.copy'),
      onclick: () => {
        void navigator.clipboard?.writeText(row.txid).then(() => say(t('row.copied')), () => { /* clipboard blocked */ });
      },
    }, icon('copy'));

    const partial = !row.complete || row.missingFee;
    return h('tr', { class: `cat-${row.category} st-${row.status}${partial ? ' incomplete' : ''}` },
      h('td', { class: 'nowrap' },
        row.date ? fmtDate(row.date) : null,
        row.status === 'pending' ? h('span', { class: 'badge' }, t('row.pending')) : null,
        !row.date && row.status === 'confirmed' ? h('span', { class: 'badge warn' }, t('row.undated')) : null,
        !row.complete ? h('div', {}, h('span', { class: 'badge warn' }, t('row.partial'))) : null),
      h('td', {}, h('div', { class: 'type-cell' }, select,
        h('span', { class: 'pool' }, `${t('col.pool')}: ${poolName.includes('.') ? t(poolName as Key) : poolName}`))),
      h('td', { class: 'num mono amount' }, row.category === 'transfer' && row.amountZec === 0
        ? h('span', { class: 'muted', title: t('row.internalHint') }, t('row.internalAmount')) : fmtZec(row.amountZec, true)),
      h('td', { class: 'num' }, fiatCell(row.amountFiat, row.amountUsd, currency),
        row.provisionalPrice ? h('div', {}, h('span', { class: 'badge warn' }, t('price.provisional'))) : null,
        row.date && row.priceFiat == null && (row.amountZec || row.feeZec)
          ? h('div', {}, h('span', { class: 'badge warn' }, t('row.noRate', { cur: currency }))) : null),
      h('td', { class: 'num mono muted' },
        row.missingFee ? h('span', { class: 'badge warn' }, t('row.feeUnknown')) : row.feeKnown ? fmtZec(row.feeZec) : '—'),
      h('td', { class: 'num mono balance' }, fmtZec(row.balanceZec)),
      h('td', { class: 'memo' }, memoCell(row.memo), calcToggle(row, currency)),
      h('td', { class: 'nowrap' }, h('div', { class: 'txid' }, h('span', { class: 'mono', title: row.txid }, short), copy),
        row.height != null ? h('div', { class: 'height' }, t('row.height', { n: String(row.height) })) : null),
    );
  }

  /**
   * "How it was counted" under a row: what left or reached the wallet versus what goes into the
   * books, so a judge sees at once that change is not income and the fee is a separate line.
   */
  function howCounted(row: PricedRow, currency: Currency): HTMLElement | null {
    const raw = data?.txs.find((x) => x.txid === row.txid);
    if (!raw || (row.amountZec === 0 && !row.feeZec && raw.kind !== 'internal')) return null;
    const line = (label: string, zec: number, cls = '', signed = true) =>
      h('div', { class: `calc-row ${cls}` }, h('span', {}, label), h('span', { class: 'mono num' }, fmtZec(zec, signed)));
    const rows: (HTMLElement | null)[] = [];
    const feeKnown = row.feeKnown && row.feeZec > 0;
    if (raw.kind === 'received') {
      rows.push(line(t('calc.arrived'), row.balanceDeltaZec), h('p', {}, t('calc.senderFee')));
    } else if (raw.kind === 'internal') {
      rows.push(line(t('calc.moved'), raw.amountZat / 1e8, 'muted', false),
        feeKnown ? line(t('calc.fee'), -row.feeZec) : null,
        h('p', {}, t('calc.internal')));
    } else {
      rows.push(line(t('calc.left'), row.balanceDeltaZec),
        h('div', { class: 'calc-sep' }, t('calc.inBooks')),
        line(t(row.category === 'expense' ? 'calc.expense' : 'calc.booked'), row.amountZec),
        feeKnown ? line(t('calc.fee'), -row.feeZec) : null,
        h('p', {}, t('calc.change')),
        feeKnown ? h('p', {}, t('calc.wallets', { total: fmtZec(row.balanceDeltaZec, true), amount: fmtZec(row.amountZec, true), fee: fmtZec(-row.feeZec, true) })) : null);
    }
    if (row.date) {
      rows.push(h('p', { class: 'muted' }, row.priceUsd != null
        ? t('calc.rate', { date: fmtDate(row.date), usd: fmtUsd(row.priceUsd), local: currency !== 'USD' && row.priceFiat != null ? ` · ${fmtFiat(row.priceFiat, currency)}` : '' })
        : t('calc.noRate', { date: fmtDate(row.date) })));
    }
    return h('div', { class: 'calc-body' }, ...rows);
  }

  /** Button in the memo cell that opens the breakdown as a full-width row under the journal row. */
  function calcToggle(row: PricedRow, currency: Currency): HTMLElement | null {
    const body = howCounted(row, currency);
    if (!body) return null;
    const btn = h('button', { type: 'button', class: 'calc-toggle', 'aria-expanded': 'false' }, t('calc.title')) as HTMLButtonElement;
    let sub: HTMLElement | null = null;
    btn.addEventListener('click', () => {
      const tr = btn.closest('tr');
      if (!tr) return;
      if (sub?.isConnected) {
        sub.remove();
        btn.setAttribute('aria-expanded', 'false');
        return;
      }
      sub = h('tr', { class: 'calc-tr' }, h('td', { colspan: String(tr.children.length) }, body));
      tr.after(sub);
      btn.setAttribute('aria-expanded', 'true');
    });
    return btn;
  }

  function memoCell(memo: string): Node {
    if (!memo) return h('span', { class: 'muted' }, t('row.noMemo'));
    if (memo.length <= 60) return document.createTextNode(memo);
    const short = `${memo.slice(0, 60)}…`;
    const btn = h('button', { type: 'button', class: 'text memo-toggle', 'aria-expanded': 'false' }, short);
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? memo : short;
    });
    return btn;
  }

  function months(r: PricedReport) {
    // Undated rows (usually pending) get their own line, so months add up to the totals above.
    const undated = r.rows.filter((row) => !row.date);
    const rows: { month: string; incomeZec: number; expenseZec: number; feesZec: number; incomeFiat: number; incomeUsd: number;
      expenseFiat: number; expenseUsd: number; missingPrices: number; missingFiatPrices: number }[] = [...r.byMonth];
    if (undated.length) {
      const sum = (pick: (row: PricedRow) => number) => undated.reduce((n, row) => n + pick(row), 0);
      rows.push({
        month: '', incomeZec: sum((x) => (x.category === 'income' ? x.amountZec : 0)),
        expenseZec: sum((x) => (x.category === 'expense' ? -x.amountZec : 0)), feesZec: sum((x) => x.feeZec),
        incomeFiat: 0, incomeUsd: 0, expenseFiat: 0, expenseUsd: 0, missingPrices: undated.length, missingFiatPrices: undated.length,
      });
    }
    if (!rows.length) return null;
    // "—" instead of 0,00 when the month has rows but none of them has a rate.
    const known = (v: number, missing: number) => (missing > 0 && v === 0 ? null : v);
    const cols: Key[] = ['col.month', 'col.incomeZec', 'col.incomeFiat', 'col.expenseZec', 'col.expenseFiat', 'col.feesZec'];
    const cur = fiatLabel(r.currency);
    // Only the scrollable table is a named region; a second landmark with the same name confuses screen readers.
    return h('section', { class: 'months' },
      h('h2', { id: 'months-title' }, t('months.title')),
      h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-labelledby': 'months-title' },
        h('table', {},
          h('thead', {}, h('tr', {}, ...cols.map((c, i) => h('th', { scope: 'col', class: i ? 'num' : '' }, t(c, { cur }))))),
          h('tbody', {}, ...rows.map((m) => h('tr', {},
            h('th', { scope: 'row' }, m.month ? fmtMonth(m.month) : t('months.undated')),
            h('td', { class: 'num mono' }, fmtZec(m.incomeZec)),
            h('td', { class: 'num' }, fiatCell(known(m.incomeFiat, m.missingFiatPrices), known(m.incomeUsd, m.missingPrices), r.currency)),
            h('td', { class: 'num mono' }, fmtZec(m.expenseZec)),
            h('td', { class: 'num' }, fiatCell(known(m.expenseFiat, m.missingFiatPrices), known(m.expenseUsd, m.missingPrices), r.currency)),
            h('td', { class: 'num mono muted' }, fmtZec(m.feesZec)),
          ))),
        ),
      ),
    );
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

/** Chosen currency on top, USD under it (unless USD was chosen). "—" when there is no price for that day. */
function fiatCell(local: number | null, usd: number | null, currency: Currency): HTMLElement {
  if (currency === 'USD') return h('span', {}, usd != null ? fmtUsd(usd) : '—');
  if (local == null && usd == null) return h('span', {}, '—');
  return h('span', { class: 'fiat-pair' },
    h('span', {}, local != null ? fmtFiat(local, currency) : '—'),
    h('span', { class: 'muted' }, usd != null ? fmtUsd(usd) : '—'));
}

/** Column header part: "EUR / USD", or just "USD". */
function fiatLabel(currency: Currency): string {
  return currency === 'USD' ? 'USD' : `${currency} / USD`;
}

/** "EUR · Euro" in the page language, falling back to the bare code. */
/** "Euro" / "Евро" in the page language, falling back to the bare code. */
function currencyTitle(code: Currency): string {
  try {
    const name = new Intl.DisplayNames([getLang() === 'en' ? 'en' : 'ru'], { type: 'currency' }).of(code);
    return name && name !== code ? name[0].toUpperCase() + name.slice(1) : code;
  } catch {
    return code;
  }
}

/** "$", "€", "₸", "R$"… (narrow symbol, so it fits a small badge). */
function currencySymbol(code: Currency): string {
  try {
    const part = new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0).find((p) => p.type === 'currency');
    return part?.value ?? code;
  } catch {
    return code;
  }
}

/**
 * Sample mode: illustrative ZEC/USD from mock.ts, converted to KZT with the real NBK USD/KZT
 * of that day from the bundled price snapshot (same origin, so it works without internet access
 * to third parties). Falls back to a round illustrative rate if the snapshot cannot be read.
 */
async function samplePrices(): Promise<DailyPrices> {
  const usd: PriceTable = { ...SAMPLE_PRICES };
  let real: DailyPrices = {};
  try {
    const [usdKzt, fx] = await Promise.all([fetchDailyPrices(0, 0), fetchFxRates()]);
    real = withFx(usdKzt, fx);
  } catch { /* fallback below */ }
  const kzt: PriceTable = {};
  for (const [day, price] of Object.entries(usd)) {
    const rUsd = real[day];
    const rKzt = real[FIAT]?.KZT?.[day];
    const usdKzt = rUsd && rKzt ? rKzt / rUsd : 500;
    kzt[day] = Math.round(price * usdKzt * 10_000) / 10_000;
  }
  // Other currencies: the real USD/X rate of that day applied to the illustrative ZEC/USD.
  return withFx(Object.assign(usd, { [FIAT]: { USD: { ...SAMPLE_PRICES }, KZT: kzt } }), real[USD_FX] ?? {});
}

/** Short animation for "Reset period": each date shrinks into a dot that lands on the button, which shows a bin. */
const ZCASH_LAUNCH = '2016-10-28';

function flyIntoBin(inputs: HTMLInputElement[], button: HTMLElement) {
  const target = button.getBoundingClientRect();
  const tx = target.left + target.width / 2;
  const ty = target.top + target.height / 2;
  for (const input of inputs) {
    const box = input.getBoundingClientRect();
    const ghost = h('span', { class: 'date-ghost', 'aria-hidden': 'true' }, fmtDate(input.value));
    ghost.style.left = `${box.left + 12}px`;
    ghost.style.top = `${box.top + box.height / 2}px`;
    document.body.append(ghost);
    const g = ghost.getBoundingClientRect();
    const dx = tx - (g.left + g.width / 2);
    const dy = ty - (g.top + g.height / 2);
    // A soft arc: lift a little, glide over, shrink into a dot at the button.
    ghost.animate([
      { transform: 'translate(0, -50%) scale(1)', opacity: 0, borderRadius: '8px', offset: 0 },
      { transform: 'translate(0, calc(-50% - 6px)) scale(1.04)', opacity: 1, offset: 0.12 },
      { transform: `translate(${dx * 0.45}px, calc(-50% + ${dy * 0.45 - 22}px)) scale(0.72)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx * 0.85}px, calc(-50% + ${dy * 0.85 - 8}px)) scale(0.3)`, opacity: 0.9, borderRadius: '50%', offset: 0.82 },
      { transform: `translate(${dx}px, calc(-50% + ${dy}px)) scale(0.08)`, opacity: 0, borderRadius: '50%', offset: 1 },
    ], { duration: 820, easing: 'cubic-bezier(.33,0,.2,1)', fill: 'forwards' }).finished.finally(() => ghost.remove());
  }
  button.classList.remove('binning');
  void button.offsetWidth; // restart the animation if clicked twice
  button.classList.add('binning');
  setTimeout(() => button.classList.remove('binning'), 1400);
}

/** Totals "recount" from zero after a currency change (≈0.7 s, eased). */
function countUp(root: HTMLElement | null) {
  if (!root || reducedMotion()) return;
  const cells = [...root.querySelectorAll<HTMLElement>('.tile .fiat.local[data-v]')];
  const start = performance.now();
  const dur = 700;
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    for (const el of cells) {
      const v = Number(el.dataset.v);
      if (!Number.isFinite(v)) continue;
      el.textContent = fmtFiat(k === 1 ? v : v * e, el.dataset.cur ?? 'USD');
    }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/**
 * After a repaint the report keeps its old height as min-height, so the page cannot get
 * shorter under the reader (which makes the browser jump). Then the extra space is eased away.
 */
function settleHeight(el: HTMLElement, oldHeight: number) {
  el.style.minHeight = '';
  const newHeight = el.offsetHeight;
  if (newHeight >= oldHeight || reducedMotion()) return;
  el.style.minHeight = `${oldHeight}px`;
  const anim = el.animate([{ minHeight: `${oldHeight}px` }, { minHeight: `${newHeight}px` }],
    { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)' });
  anim.finished.then(() => { el.style.minHeight = ''; }, () => { el.style.minHeight = ''; });
  el.style.minHeight = '';
}

/**
 * Scanner progress in the page language. The scanners speak English; we only trust their
 * stage and the numbers in the message, never show the raw text.
 */
function progressText(p: ScanProgress, source: string): string {
  if (p.message === t('progress.prices')) return p.message;
  const nums = (p.message.match(/\d[\d,  ]*/g) ?? []).map((x) => Number(x.replace(/[^\d]/g, '')));
  switch (p.stage) {
    case 'init': return source === 'sample' ? t('progress.sample') : source === 'import' ? t('progress.file') : t('progress.init');
    case 'syncing':
      if (source === 'sample') return t('progress.sample');
      if (nums.length >= 2) return t('progress.syncTime', { blocks: fmtInt(nums[0]), s: fmtInt(nums[1]) });
      return nums.length ? t('progress.sync', { blocks: fmtInt(nums[0]) }) : t('progress.init');
    case 'enhancing': return t('progress.enhance');
    case 'reading': return source === 'import' ? t('progress.file') : source === 'sample' ? t('progress.sample') : t('progress.read');
    case 'done': return nums.length ? t('progress.done', { n: plural('tx', nums[0]) }) : t('progress.read');
    default: return t('progress.init');
  }
}
