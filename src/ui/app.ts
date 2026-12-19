import { detectNetwork, getScanner, type ScannerKind } from '../chain';
import { SAMPLE_PRICES } from '../chain/mock';
import { explorerUrl, toCsv } from '../ledger/csv';
import { fetchDailyPrices } from '../ledger/prices';
import { buildReport } from '../ledger/report';
import type { Category, LedgerReport, Network, PriceTable, RawTx } from '../types';
import { download, fmtUsd, fmtZec, h } from './dom';

interface State {
  txs: RawTx[];
  prices: PriceTable;
  network: Network;
  source: ScannerKind;
  overrides: Record<string, Category>;
}

const OVERRIDES_KEY = 'zl.overrides.v1';
const CATEGORY_LABEL: Record<Category, string> = {
  income: 'Income',
  expense: 'Expense',
  transfer: 'Internal transfer',
};

export function mountApp(root: HTMLElement) {
  let state: State | null = null;

  const keyInput = h('textarea', {
    id: 'ufvk', rows: '3', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off',
    placeholder: 'uview1… (mainnet) or uviewtest1… (testnet)',
  });
  const birthdayInput = h('input', {
    id: 'birthday', type: 'number', min: '419200', inputmode: 'numeric', placeholder: 'e.g. 3600000',
  });
  const scanBtn = h('button', { class: 'primary', type: 'submit' }, 'Scan privately');
  const sampleBtn = h('button', { type: 'button', class: 'ghost' }, 'Try with sample data');
  const status = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
  const results = h('section', { class: 'results', hidden: true });

  const form = h('form', { class: 'card key-form' },
    h('label', { for: 'ufvk' }, 'Unified Full Viewing Key'),
    keyInput,
    h('div', { class: 'row' },
      h('div', { class: 'field' },
        h('label', { for: 'birthday' }, 'Wallet birthday (block height)'),
        birthdayInput,
      ),
      h('div', { class: 'actions' }, sampleBtn, scanBtn),
    ),
    h('p', { class: 'hint' },
      'The key stays in this browser tab. Blocks are downloaded from a public lightwalletd server and decrypted locally. ',
      'A viewing key can see all history but cannot spend.'),
    status,
  );

  root.replaceChildren(
    h('header', { class: 'top' },
      h('div', { class: 'brand' },
        h('span', { class: 'logo', 'aria-hidden': 'true' }, 'ⓩ'),
        h('div', {}, h('h1', {}, 'Zcash Ledger'), h('p', {}, 'Private books for shielded money')),
      ),
    ),
    h('main', {},
      h('section', { class: 'intro' },
        h('h2', {}, 'Get paid privately. Keep honest books.'),
        h('p', {},
          'Paste a viewing key and get an accountant-ready ledger: income, expenses and fees, ',
          'change kept apart from real spending, memos as payment purpose, USD value on the day of each payment, CSV export.'),
      ),
      form,
      results,
    ),
    h('footer', { class: 'foot' },
      'Open source · runs entirely in your browser · built at Zcash Build Weekend 2026'),
  );

  const setBusy = (busy: boolean) => {
    scanBtn.disabled = busy;
    sampleBtn.disabled = busy;
    keyInput.disabled = busy;
    birthdayInput.disabled = busy;
  };

  async function run(source: ScannerKind) {
    status.className = 'status';
    let network: Network = 'main';
    let ufvk = '';
    let birthday = 0;
    if (source === 'webzjs') {
      ufvk = keyInput.value.trim();
      const net = detectNetwork(ufvk);
      if (!net) return fail('This does not look like a Unified Full Viewing Key (it should start with uview1 or uviewtest1).');
      network = net;
      birthday = Number(birthdayInput.value);
      if (!Number.isInteger(birthday) || birthday < 1) return fail('Enter the block height the wallet was created at. Scanning starts there.');
    }

    setBusy(true);
    try {
      const txs = await getScanner(source).scan(
        { ufvk, birthdayHeight: birthday, network },
        (p) => { status.textContent = p.message; },
      );
      // Forget the key as soon as the scan is done.
      keyInput.value = '';

      let prices: PriceTable = {};
      if (source === 'sample') {
        prices = SAMPLE_PRICES;
      } else {
        const times = txs.map((t) => t.timestamp).filter((t): t is number => t != null);
        if (times.length) {
          status.textContent = 'Fetching ZEC/USD daily prices…';
          prices = await fetchDailyPrices(Math.min(...times), Math.max(...times));
        }
      }
      state = { txs, prices, network, source, overrides: loadOverrides() };
      status.textContent = `${txs.length} transactions found.`;
      render();
    } catch (e) {
      console.error(e);
      fail(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function fail(msg: string) {
    status.className = 'status error';
    status.textContent = msg;
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); void run('webzjs'); });
  sampleBtn.addEventListener('click', () => void run('sample'));

  function render() {
    if (!state) return;
    const s = state;
    const report = buildReport(s.txs, s.prices, s.overrides);
    results.hidden = false;
    const parts: (HTMLElement | null)[] = [
      s.source === 'sample'
        ? h('p', { class: 'banner' }, 'Sample data: an invented design studio, illustrative prices. Paste a real viewing key to see your own books.')
        : null,
      summary(report),
      toolbar(report, s.network),
      ledgerTable(report, s.network, (txid, cat) => {
        s.overrides[txid] = cat;
        saveOverrides(s.overrides);
        render();
      }),
      months(report),
    ];
    results.replaceChildren(...parts.filter((n): n is HTMLElement => n !== null));
  }

  function toolbar(report: LedgerReport, network: Network) {
    return h('div', { class: 'toolbar' },
      h('h3', {}, 'Ledger'),
      h('div', { class: 'actions' },
        h('button', {
          type: 'button',
          onclick: () => download(`zcash-ledger-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(report, network), 'text/csv;charset=utf-8'),
        }, 'Export CSV'),
        h('button', { type: 'button', class: 'ghost', onclick: () => window.print() }, 'Print / PDF'),
      ),
      h('p', { class: 'hint small' }, 'The export contains transaction ids and amounts. Share it only with people you would show the viewing key to.'),
    );
  }
}

function summary(r: LedgerReport) {
  const t = r.totals;
  const tile = (label: string, zec: number, usd: number | null, cls: string) =>
    h('div', { class: `tile ${cls}` },
      h('span', { class: 'label' }, label),
      h('span', { class: 'zec' }, `${fmtZec(zec)} ZEC`),
      h('span', { class: 'usd' }, fmtUsd(usd)),
    );
  return h('div', { class: 'tiles' },
    tile('Income', t.incomeZec, t.incomeUsd, 'in'),
    tile('Expenses', t.expenseZec, t.expenseUsd, 'out'),
    tile('Fees', t.feesZec, t.feesUsd, 'fee'),
    tile('Net', t.netZec, t.incomeUsd - t.expenseUsd - t.feesUsd, 'net'),
    t.missingPrices
      ? h('p', { class: 'hint small span' }, `${t.missingPrices} transaction(s) have no USD price yet (pending or price service unavailable).`)
      : null,
  );
}

function ledgerTable(
  r: LedgerReport,
  network: Network,
  onCategory: (txid: string, c: Category) => void,
) {
  const head = h('tr', {}, ...['Date', 'Category', 'Amount ZEC', 'Fee', 'USD', 'Purpose (memo)', 'Balance', 'Tx']
    .map((c) => h('th', { scope: 'col' }, c)));
  const body = h('tbody', {});
  for (const row of [...r.rows].reverse()) {
    const select = h('select', { 'aria-label': 'Category' },
      ...(Object.keys(CATEGORY_LABEL) as Category[]).map((c) =>
        h('option', { value: c, selected: c === row.category }, CATEGORY_LABEL[c])),
    );
    select.addEventListener('change', () => onCategory(row.txid, select.value as Category));
    body.append(h('tr', { class: `cat-${row.category} st-${row.status}` },
      h('td', { class: 'nowrap' }, row.date || 'pending'),
      h('td', {}, select),
      h('td', { class: 'num amount' }, fmtZec(row.amountZec, true)),
      h('td', { class: 'num muted' }, row.feeZec ? fmtZec(row.feeZec) : ''),
      h('td', { class: 'num' }, row.amountUsd != null ? fmtUsd(row.amountUsd) : '—'),
      h('td', { class: 'memo' }, row.memo || h('span', { class: 'muted' }, 'no memo')),
      h('td', { class: 'num muted' }, fmtZec(row.balanceZec)),
      h('td', {},
        h('a', { href: explorerUrl(row.txid, network), target: '_blank', rel: 'noopener noreferrer', class: 'mono' },
          `${row.txid.slice(0, 8)}…`)),
    ));
  }
  return h('div', { class: 'table-wrap' }, h('table', { class: 'ledger' }, h('thead', {}, head), body));
}

function months(r: LedgerReport) {
  if (!r.byMonth.length) return null;
  return h('div', { class: 'months' },
    h('h3', {}, 'By month'),
    h('div', { class: 'table-wrap' },
      h('table', {},
        h('thead', {}, h('tr', {}, ...['Month', 'Income ZEC', 'Income USD', 'Expenses ZEC', 'Expenses USD', 'Fees ZEC']
          .map((c) => h('th', { scope: 'col' }, c)))),
        h('tbody', {}, ...r.byMonth.map((m) => h('tr', {},
          h('td', {}, m.month),
          h('td', { class: 'num' }, fmtZec(m.incomeZec)),
          h('td', { class: 'num' }, fmtUsd(m.incomeUsd)),
          h('td', { class: 'num' }, fmtZec(m.expenseZec)),
          h('td', { class: 'num' }, fmtUsd(m.expenseUsd)),
          h('td', { class: 'num muted' }, fmtZec(m.feesZec)),
        ))),
      ),
    ),
  );
}

function loadOverrides(): Record<string, Category> {
  try {
    return JSON.parse(localStorage.getItem(OVERRIDES_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveOverrides(o: Record<string, Category>) {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(o));
  } catch { /* ignore */ }
}
