import { getScanner } from '../chain';
import { ImportScanner, TransactionError } from '../chain/import';
import { SAMPLE_PRICES } from '../chain/mock';
import { toCsv } from '../ledger/csv';
import { fetchDailyPrices, KZT, type DailyPrices } from '../ledger/prices';
import { buildReport, utcDate, type PricedReport, type PricedRow } from '../ledger/report';
import type { Grouping } from '../ledger/tax';
import type {
  Category, Network, PriceTable, RawTx, ScanProgress, Scanner,
} from '../types';
import { download, h, icon } from './dom';
import {
  fmtDate, fmtInt, fmtKzt, fmtMonth, fmtUsd, fmtZec, getLang, LANG_LABEL, LANGS, plural, setLang, t,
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
  let busy: { stage: ScanProgress['stage']; detail: string } | null = null;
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
    placeholder: '2800000', 'aria-describedby': 'birthday-hint birthday-est birthday-error',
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

    busy = { stage: 'init', detail: '' };
    render();
    progressEl?.scrollIntoView({ block: 'nearest' });
    const onProgress = (p: ScanProgress) => {
      if (id !== runId || !busy) return;
      // No percent: WebZjs sync() cannot report one. Localised stage + the scanner's own detail line.
      busy = { stage: p.stage, detail: p.message };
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
          prices = await fetchDailyPrices();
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
      getLang() === 'kk' ? h('p', {}, t('kk.draft')) : null,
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
      'aria-label': t(keyVisible ? 'key.hideAria' : 'key.showAria'),
      onclick: () => {
        keyVisible = !keyVisible;
        applyKeyMask();
        eye.replaceChildren(icon(keyVisible ? 'eyeOff' : 'eye'), h('span', {}, t(keyVisible ? 'key.hide' : 'key.show')));
        eye.setAttribute('aria-pressed', String(keyVisible));
        eye.setAttribute('aria-label', t(keyVisible ? 'key.hideAria' : 'key.showAria'));
      },
    }, icon(keyVisible ? 'eyeOff' : 'eye'), h('span', {}, t(keyVisible ? 'key.hide' : 'key.show')));
    applyKeyMask();

    forgetBtn = h('button', { type: 'button', class: 'danger', onclick: forget, hidden: !keyPresent() }, t('forget.button'));
    scanBtn = h('button', { type: 'submit', class: 'primary', disabled: !!busy },
      busy ? t('scan.busy') : t('scan.button'));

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
        h('details', { class: 'more' }, h('summary', {}, t('birthday.how')), h('p', {}, t('birthday.howText'))),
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
    // Wide screens (the 1920×1080 demo) show the privacy picture under the headline, in the left column;
    // narrow ones keep it in the "How it works" details inside the form.
    const aside = h('aside', { class: 'card privacy-aside', 'aria-labelledby': 'aside-title' },
      h('h2', { id: 'aside-title' }, t('privacy.how')),
      flowDiagram(),
    );
    const intro = h('section', { class: 'intro', hidden: !!(busy || failure) },
      h('p', { class: 'eyebrow' }, h('img', { src: '/logo.svg', alt: '', width: '20', height: '20' }), t('intro.eyebrow')),
      h('h2', { id: 'intro-title' }, t('intro.title')),
      h('p', {}, t('intro.lead')),
      h('ul', { class: 'chips', 'aria-label': 'Zcash' },
        ...['Orchard', 'Sapling', t('intro.chip.ufvk'), t('intro.chip.any')].map((c) => h('li', {}, c))),
      aside,
    );
    const col = h('div', { class: 'form-col' });
    if (busy) col.append(progressCard());
    else if (failure) col.append(failureCard(failure));
    col.append(form);
    const out: HTMLElement[] = [intro, col];

    // Restore field errors after a re-render (e.g. language switch).
    queueMicrotask(() => { showFieldError('key'); showFieldError('bd'); updateEstimate(); });
    return out;
  }

  function flowDiagram() {
    const box = (title: Key, text: Key, cls: string) =>
      h('div', { class: `flow-box ${cls}` }, h('strong', {}, t(title)), h('span', {}, t(text)));
    return h('div', { class: 'flow-wrap' },
      h('div', { class: 'flow' },
        box('privacy.browser', 'privacy.browserText', 'local'),
        h('span', { class: 'flow-arrow', 'aria-hidden': 'true' }, '⇄'),
        h('div', { class: 'flow-col' },
          box('privacy.server', 'privacy.serverText', 'remote'),
          box('privacy.prices', 'privacy.pricesText', 'remote'),
        ),
      ),
      h('p', {}, h('a', { href: `${REPO_URL}#readme`, rel: 'noopener noreferrer' }, t('privacy.more'))),
    );
  }

  function privacyBlock() {
    return h('div', { class: 'privacy' },
      h('p', { class: 'privacy-line' }, h('strong', {}, t('privacy.line'))),
      h('details', { class: 'more privacy-details' }, h('summary', {}, t('privacy.how')), flowDiagram()),
    );
  }

  function progressCard() {
    const fill = h('div', { class: 'bar-fill' });
    // Indeterminate on purpose: no aria-valuenow, so screen readers do not announce a fake percent.
    const bar = h('div', { class: 'bar indeterminate', role: 'progressbar', 'aria-label': t('progress.title') }, fill);
    const msg = h('p', { class: 'progress-msg', role: 'status', 'aria-live': 'polite' });
    const detail = h('p', { class: 'hint progress-detail mono' });
    progressEl = h('section', { class: 'card progress', 'aria-labelledby': 'progress-title' },
      h('h2', { id: 'progress-title' }, t('progress.title')),
      bar,
      msg,
      detail,
      lastSource === 'webzjs' ? h('p', { class: 'hint' }, t('progress.long')) : null,
      h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'secondary', onclick: cancel }, t('progress.cancel'))),
    );
    paintProgress();
    return progressEl;
  }

  function paintProgress() {
    if (!busy) return;
    if (scanBtn) scanBtn.textContent = t('scan.busy');
    if (!progressEl) return;
    const msg = progressEl.querySelector<HTMLElement>('.progress-msg')!;
    const detail = progressEl.querySelector<HTMLElement>('.progress-detail')!;
    const stageText = t(`stage.${busy.stage}` as Key);
    if (msg.textContent !== stageText) msg.textContent = stageText; // announce stage changes only
    detail.textContent = busy.detail;
  }

  function failureCard(f: Failure) {
    return h('section', { class: 'card failure', role: 'alert', 'aria-labelledby': 'fail-title' },
      h('h2', { id: 'fail-title', tabindex: '-1' }, icon('warn'), h('span', {}, t(`fail.title.${f.kind}` as Key))),
      h('p', {}, f.invalidRow ? t('err.row', { row: f.invalidRow.row, field: f.invalidRow.field })
        : t(`fail.do.${f.kind}` as Key)),
      f.keyErased ? h('p', { class: 'hint' }, t('fail.keyErased')) : null,
      f.detail ? h('details', { class: 'more' }, h('summary', {}, t('fail.details')), h('pre', { class: 'mono' }, f.detail)) : null,
      h('div', { class: 'form-actions' },
        h('button', {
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

    const from = h('input', { id: 'f-from', type: 'date', value: filter.from });
    const to = h('input', { id: 'f-to', type: 'date', value: filter.to });
    const onFilter = () => { filter.from = from.value; filter.to = to.value; paintReport(); };
    from.addEventListener('change', onFilter);
    to.addEventListener('change', onFilter);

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
      h('fieldset', { class: 'period' },
        h('legend', {}, t('filter.legend')),
        h('div', { class: 'period-fields' },
          h('div', {}, h('label', { for: 'f-from' }, t('filter.from')), from),
          h('div', {}, h('label', { for: 'f-to' }, t('filter.to')), to),
          h('button', {
            type: 'button', class: 'text',
            onclick: () => { from.value = to.value = ''; onFilter(); },
          }, t('filter.reset')),
        ),
      ),
      h('div', { class: 'csv' },
        h('button', { type: 'button', class: 'primary', onclick: () => exportCsv(d) }, t('csv.button')),
        h('p', { class: 'hint' }, t('csv.warn')),
      ),
    );
    paintReport();
    return out;
  }

  let toolbarEl: HTMLElement | null = null;

  /** Report for the selected period. Balance column keeps the true running balance. */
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
    if (!data || !reportEl || !toolbarEl) return;
    const d = data;
    const report = periodReport(d);
    const nPartial = report.rows.filter((r) => !r.complete).length;
    const nFee = report.rows.filter((r) => r.complete && r.missingFee).length;
    const reversed = Boolean(filter.from && filter.to && filter.from > filter.to);
    toolbarEl.querySelector('button.primary')!.toggleAttribute('disabled', !report.rows.length);

    if (!d.txs.length) {
      reportEl.replaceChildren(emptyState());
      return;
    }
    reportEl.replaceChildren(
      h('h2', { id: 'results-title', tabindex: '-1' }, t('totals.title')),
      nPartial ? h('p', { class: 'notice' }, icon('warn'), h('span', {}, t('totals.partial', { n: plural('row', nPartial) }))) : h('span', { hidden: true }),
      nFee ? h('p', { class: 'notice' }, icon('warn'), h('span', {}, t('totals.incomplete', { n: plural('row', nFee) }))) : h('span', { hidden: true }),
      tiles(report),
      toolbarEl,
      report.rows.length ? taxStatement(report.rows, grouping, d.source === 'sample', value => {
        grouping = value;
        paintReport();
        reportEl?.querySelector<HTMLButtonElement>('.tax-switch [aria-pressed="true"]')?.focus({ preventScroll: true });
      }) : h('span', { hidden: true }),
      h('h2', {}, t('journal.title')),
      report.rows.length
        ? ledgerTable(report)
        : emptyPeriod(reversed),
      months(report) ?? h('span', { hidden: true }),
    );
    if (focusTxid) reportEl.querySelector<HTMLElement>(`select[data-txid="${CSS.escape(focusTxid)}"]`)?.focus();
  }

  function emptyState() {
    // E5: what happened, the likely reason for this source, one action that fixes it.
    const src = data?.source;
    const why: Key = src === 'import' ? 'empty.whyImport' : 'empty.why';
    const action = src === 'import'
      ? h('button', { type: 'button', class: 'secondary', onclick: () => fileInput.click() }, t('empty.actionImport'))
      : h('button', { type: 'button', class: 'secondary', onclick: editBirthday }, t('empty.action'));
    return h('section', { class: 'card empty', 'aria-labelledby': 'results-title' },
      h('h2', { id: 'results-title', tabindex: '-1' }, t('empty.title')),
      h('p', {}, t(why)),
      src === 'webzjs' ? h('p', { class: 'hint' }, t('empty.keyAgain')) : null,
      h('div', { class: 'form-actions start' }, action),
    );
  }

  function emptyPeriod(reversed: boolean) {
    return h('div', { class: 'card empty', role: 'status' },
      h('p', {}, t(reversed ? 'err.period' : 'empty.period')),
      h('div', { class: 'form-actions start' },
        h('button', {
          type: 'button', class: 'secondary',
          onclick: () => {
            filter.from = filter.to = '';
            toolbarEl?.querySelectorAll<HTMLInputElement>('input[type=date]').forEach((i) => { i.value = ''; });
            paintReport();
          },
        }, t('filter.reset'))),
    );
  }

  function exportCsv(d: Data) {
    const report = periodReport(d);
    const day = new Date().toISOString().slice(0, 10);
    const name = d.source === 'sample' ? 'zcash-ledger-SAMPLE.csv' : `zcash-ledger-${day}.csv`;
    download(name, toCsv(report, d.network), 'text/csv;charset=utf-8');
    say(t('csv.done', { file: name }));
  }

  function tiles(r: PricedReport) {
    const x = r.totals;
    const tile = (label: Key, zec: number, usd: number, kzt: number, cls: string, sign = '') =>
      h('div', { class: `tile ${cls}` },
        h('span', { class: 'label' }, t(label)),
        h('span', { class: 'zec' }, `${sign}${fmtZec(zec)}`, h('span', { class: 'unit' }, ' ZEC')),
        // International readers (English) see USD first, Kazakh and Russian readers KZT first.
        ...(usdFirst()
          ? [h('span', { class: 'fiat kzt' }, fmtUsd(usd)), h('span', { class: 'fiat' }, fmtKzt(kzt))]
          : [h('span', { class: 'fiat kzt' }, fmtKzt(kzt)), h('span', { class: 'fiat' }, fmtUsd(usd))]),
      );
    const cents = (n: number) => Math.round(n * 100) / 100;
    const missing = r.rows.filter(row =>
      (row.amountZec || row.feeZec) && (row.priceUsd == null || row.priceKzt == null)).length;
    const provisional = r.rows.filter(row => row.provisionalPrice && (row.amountZec || row.feeZec)).length;
    return h('div', { class: 'tiles' },
      tile('income', x.incomeZec, x.incomeUsd, x.incomeKzt, 'in', x.incomeZec ? '+' : ''),
      tile('expenses', x.expenseZec, x.expenseUsd, x.expenseKzt, 'out', x.expenseZec ? '−' : ''),
      tile('fees', x.feesZec, x.feesUsd, x.feesKzt, 'fee', x.feesZec ? '−' : ''),
      tile('net', x.netZec, cents(x.incomeUsd - x.expenseUsd - x.feesUsd), cents(x.incomeKzt - x.expenseKzt - x.feesKzt), 'net'),
      missing ? h('p', { class: 'hint span' }, t('totals.missing', { n: plural('tx', missing) })) : null,
      provisional ? h('p', { class: 'hint span' }, t('price.provisionalNote', { n: plural('tx', provisional) })) : null,
      x.transfersCount ? h('p', { class: 'hint span' }, t('totals.transfers', { n: plural('tx', x.transfersCount) })) : null,
    );
  }

  function ledgerTable(r: PricedReport) {
    const cols: [Key, string][] = [
      ['col.date', ''], ['col.type', ''], ['col.amount', 'num'], ['col.fiat', 'num'], ['col.fee', 'num'],
      ['col.memo', ''], ['col.txid', ''],
    ];
    const head = h('tr', {}, ...cols.map(([k, cls]) => h('th', { scope: 'col', class: cls }, t(k))));
    const body = h('tbody', {});
    // Newest first on screen; CSV keeps the ledger order (oldest first) and the running balance column.
    for (const row of [...r.rows].reverse()) body.append(ledgerRow(row));

    const x = r.totals;
    const foot = h('tr', {},
      h('th', { scope: 'row', colspan: '2' }, t('total.row')),
      h('td', { class: 'num mono' }, fmtZec(x.incomeZec - x.expenseZec, true)),
      h('td', { class: 'num' }, fiatCell(Math.round((x.incomeKzt - x.expenseKzt) * 100) / 100, Math.round((x.incomeUsd - x.expenseUsd) * 100) / 100)),
      h('td', { class: 'num mono' }, fmtZec(x.feesZec)),
      h('td', { colspan: '2' }),
    );
    return h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': t('journal.title') },
      h('table', { class: 'ledger' }, h('thead', {}, head), body, h('tfoot', {}, foot)));
  }

  function ledgerRow(row: PricedRow) {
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
      h('td', { class: 'num mono amount' }, fmtZec(row.amountZec, true)),
      h('td', { class: 'num' }, fiatCell(row.amountKzt, row.amountUsd),
        row.provisionalPrice ? h('div', {}, h('span', { class: 'badge warn' }, t('price.provisional'))) : null,
        row.date && row.priceKzt == null && (row.amountZec || row.feeZec)
          ? h('div', {}, h('span', { class: 'badge warn' }, t('row.noRate'))) : null),
      h('td', { class: 'num mono muted' },
        row.missingFee ? h('span', { class: 'badge warn' }, t('row.feeUnknown')) : row.feeKnown ? fmtZec(row.feeZec) : '—'),
      h('td', { class: 'memo' },
        // Not enhanced: an empty memo means "unknown", never "no memo".
        !row.complete && !row.memo ? null : memoCell(row.memo)),
      h('td', { class: 'nowrap' }, h('div', { class: 'txid' }, h('span', { class: 'mono', title: row.txid }, short), copy)),
    );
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
    if (!r.byMonth.length) return null;
    const cols: Key[] = ['col.month', 'col.incomeZec', 'col.incomeFiat', 'col.expenseZec', 'col.expenseFiat', 'col.feesZec'];
    return h('section', { class: 'months', 'aria-labelledby': 'months-title' },
      h('h2', { id: 'months-title' }, t('months.title')),
      h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-labelledby': 'months-title' },
        h('table', {},
          h('thead', {}, h('tr', {}, ...cols.map((c, i) => h('th', { scope: 'col', class: i ? 'num' : '' }, t(c))))),
          h('tbody', {}, ...r.byMonth.map((m) => h('tr', {},
            h('th', { scope: 'row' }, fmtMonth(m.month)),
            h('td', { class: 'num mono' }, fmtZec(m.incomeZec)),
            h('td', { class: 'num' }, fiatCell(m.incomeKzt, m.incomeUsd)),
            h('td', { class: 'num mono' }, fmtZec(m.expenseZec)),
            h('td', { class: 'num' }, fiatCell(m.expenseKzt, m.expenseUsd)),
            h('td', { class: 'num mono muted' }, fmtZec(m.feesZec)),
          ))),
        ),
      ),
    );
  }

  setLang(getLang());
  render();
}

/** KZT on top (the users are in Kazakhstan), USD under it. "—" when there is no price for that day. */
function fiatCell(kzt: number | null, usd: number | null): HTMLElement {
  if (kzt == null && usd == null) return h('span', {}, '—');
  const k = kzt != null ? fmtKzt(kzt) : '—';
  const u = usd != null ? fmtUsd(usd) : '—';
  return h('span', { class: 'fiat-pair' },
    h('span', {}, usdFirst() ? u : k),
    h('span', { class: 'muted' }, usdFirst() ? k : u));
}

/** English is the international version: USD leads, KZT second. */
function usdFirst(): boolean { return getLang() === 'en'; }

/**
 * Sample mode: illustrative ZEC/USD from mock.ts, converted to KZT with the real NBK USD/KZT
 * of that day from the bundled price snapshot (same origin, so it works without internet access
 * to third parties). Falls back to a round illustrative rate if the snapshot cannot be read.
 */
async function samplePrices(): Promise<DailyPrices> {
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
  return Object.assign(usd, { [KZT]: kzt });
}
