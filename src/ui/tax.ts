import { buildTaxReport, taxSheet, type Grouping } from '../ledger/tax';
import { toXlsx } from '../ledger/xlsx';
import type { PricedRow } from '../ledger/report';
import type { Currency } from '../types';
import { dayText, minorText, type SignMode } from './book';
import { download, h } from './dom';
import { fmtInt, fmtMonth, getLang, plural, t, type Key } from './i18n';

function printStatement() {
  document.body.classList.add('print-tax');
  window.addEventListener('afterprint', () => document.body.classList.remove('print-tax'), { once: true });
  window.print();
}

/** The chosen currency in the same typesetting as the journal: U+2212, thin-space groups, no symbol per cell. */
function fiatCell(v: number | null, mode: SignMode, cls: string, currency: Currency) {
  if (v == null) {
    return h('td', { class: 'r z na' },
      h('span', { 'aria-hidden': 'true' }, '—'), h('span', { class: 'sr' }, t('row.noRateK', { cur: currency })));
  }
  const tiyn = BigInt(Math.round(v * 100));
  return h('td', { class: `r z ${tiyn === 0n ? 'zero' : cls}` }, h('span', { class: 'n nw' }, minorText(tiyn, getLang(), mode)));
}

/**
 * “Summary by month and year”: one closed disclosure under the journal (C-01 A).
 * Regrouping repaints only this block; `onGrouping` lets the caller remember the choice.
 */
export function taxStatement(
  rows: PricedRow[], currency: Currency, symbol: string, grouping: Grouping, sample: boolean,
  onGrouping: (value: Grouping) => void, open = false,
): HTMLDetailsElement {
  const details = h('details', { class: 'wrap after tax', open });
  const summaryEl = h('summary', { class: 'k' }, h('h2', { id: 'tax-title', class: 'k-in' }, t('tax.title', { cur: currency })));
  const body = h('div', { class: 'tax-body' });
  details.append(summaryEl, body);

  const paint = (g: Grouping, focus = false) => {
    const report = buildTaxReport(rows, g);
    const { periods } = report;
    if (!periods.length) {
      body.replaceChildren(h('p', { class: 'hint' }, t('tax.none')));
      return;
    }
    const L = getLang();
    const first = periods[0].firstDate;
    const last = periods[periods.length - 1].lastDate;
    const dates = first === last ? dayText(first, L) : `${dayText(first, L)} – ${dayText(last, L)}`;
    const toggle = (value: Grouping) => h('button', {
      type: 'button', 'aria-pressed': String(g === value),
      onclick: () => { if (g !== value) { onGrouping(value); paint(value, true); } },
    }, t(value === 'month' ? 'tax.month' : 'tax.year'));

    const unit = symbol;
    const columns: [Key, boolean][] = [
      ['tax.period', false], ['tax.count', false], ['income', true], ['expense', true], ['fees', true], ['tax.net', true],
    ];
    const head = h('tr', {}, ...columns.map(([key, money], index) =>
      h('th', { scope: 'col', class: index ? 'r' : '' }, money ? `${t(key)}, ${unit}` : t(key))));
    const tbody = h('tbody', {});
    // AS2-03: the count is of transactions in the totals, as in the counts line above the journal
    // (internal transfers are listed there separately).
    const counted = new Map<string, number>();
    for (const r of rows) {
      if (r.status !== 'confirmed' || !r.date || r.category === 'transfer') continue;
      const key = r.date.slice(0, g === 'year' ? 4 : 7);
      counted.set(key, (counted.get(key) ?? 0) + 1);
    }
    for (const p of periods) {
      const label = g === 'month' ? fmtMonth(p.period) : p.period;
      tbody.append(h('tr', {},
        h('th', { scope: 'row', class: 'c-date' }, label,
          p.provisionalRates ? h('span', { class: 'small muted blk' }, t('price.provisional')) : null,
          p.net == null ? h('span', { class: 'small part-note blk' }, t('row.partial')) : null),
        h('td', { class: 'r num' }, fmtInt(counted.get(p.period) ?? 0)),
        fiatCell(p.income, 'always', 'inc', currency),
        fiatCell(p.expenses == null ? null : -p.expenses, 'always', 'out', currency),
        // AS2-02: the journal's colour rule: fees and the net in ink, like the journal's totals.
        fiatCell(p.fees == null ? null : -p.fees, 'always', '', currency),
        fiatCell(p.net, 'always', '', currency),
      ));
    }
    const missing = periods.reduce((n, p) => n + p.missingRates, 0);
    const fallback = periods.reduce((n, p) => n + p.referenceRates, 0);
    const provisional = periods.reduce((n, p) => n + p.provisionalRates, 0);
    const excluded = report.pending + report.undated;
    const exportXlsx = () => {
      const filename = `zcash-${currency.toLowerCase()}-${sample ? 'SAMPLE-' : ''}${g}-${first}-${last}.xlsx`;
      download(filename, toXlsx(taxSheet(report, getLang(), sample, currency)),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    };
    const parts: HTMLElement[] = [
      h('div', { class: 'tax-heading' },
        h('p', { class: 'hint' }, t('tax.range', { dates })),
        h('div', { class: 'tax-switch', role: 'group', 'aria-label': t('tax.period') }, toggle('month'), toggle('year'))),
      h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': `${t('tax.title')}, ${t('table.word')}` },
        h('table', { class: 'led desk taxt' }, h('thead', {}, head), tbody)),
    ];
    if (periods.some((p) => p.net == null)) {
      const reasons = [t('tax.draft')];
      if (missing) reasons.push(t('tax.missing', { n: plural('row', missing), cur: currency }));
      if (periods.some((p) => p.unknownFees)) reasons.push(t('tax.feeUnknown'));
      parts.push(h('p', { class: 'warn-line', role: 'status' }, reasons.join(' ')));
    }
    const notes = [sample ? t('tax.sample')
      : currency === 'KZT' ? t('tax.rates') : currency === 'USD' ? t('tax.ratesUsd') : t('tax.ratesFx', { cur: currency })];
    if (provisional) notes.push(t('price.provisionalNote', { n: plural('tx', provisional) }));
    if (fallback) notes.push(t('tax.fallback', { n: plural('tx', fallback) }));
    if (excluded) notes.push(t('tax.excluded', { n: plural('tx', excluded) }));
    parts.push(h('div', { class: 'tax-footer' },
      h('p', { class: 'hint' }, notes.join(' ')),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'link', onclick: exportXlsx }, t('tax.csv')),
        h('button', { type: 'button', class: 'link', onclick: printStatement }, t('tax.pdf')))));
    body.replaceChildren(...parts);
    if (focus) body.querySelector<HTMLButtonElement>('.tax-switch [aria-pressed="true"]')?.focus({ preventScroll: true });
  };
  paint(grouping);
  return details;
}
