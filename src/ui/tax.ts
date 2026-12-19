import { buildTaxReport, taxSheet, type Grouping } from '../ledger/tax';
import { toXlsx } from '../ledger/xlsx';
import type { PricedRow } from '../ledger/report';
import { download, downloadFx, h, reducedMotion } from './dom';
import type { Currency } from '../types';
import { fmtDate, fmtFiat, fmtInt, fmtMonth, getLang, plural, t } from './i18n';

function printStatement() {
  document.body.classList.add('print-tax');
  window.addEventListener('afterprint', () => document.body.classList.remove('print-tax'), { once: true });
  window.print();
}

export function taxStatement(
  rows: PricedRow[], currency: Currency, grouping: Grouping, sample: boolean, changeGrouping: (value: Grouping) => void,
) {
  const report = buildTaxReport(rows, grouping);
  const { periods } = report;
  const section = h('section', { class: 'tax', 'aria-labelledby': 'tax-title' });
  const title = h('h2', { id: 'tax-title' }, t('tax.title', { cur: currency }));
  if (!periods.length) {
    section.append(title, h('p', { class: 'hint' }, t('tax.none')));
    return section;
  }

  const first = periods[0].firstDate;
  const last = periods[periods.length - 1].lastDate;
  const dates = first === last ? fmtDate(first) : `${fmtDate(first)} – ${fmtDate(last)}`;
  const range = t('tax.range', { dates });
  // Segmented switch: a plate slides to the chosen option, then the table regroups.
  const plate = h('span', { class: 'seg-plate', 'aria-hidden': 'true' });
  const place = (btn: HTMLElement) => {
    plate.style.width = `${btn.offsetWidth}px`;
    plate.style.transform = `translateX(${btn.offsetLeft}px)`;
  };
  const toggle = (value: Grouping) => {
    const btn = h('button', { type: 'button', 'aria-pressed': String(grouping === value) },
      t(value === 'month' ? 'tax.month' : 'tax.year'));
    btn.addEventListener('click', () => {
      if (grouping === value) return;
      if (reducedMotion()) { changeGrouping(value); return; }
      switcher.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      switcher.classList.add('moving');
      place(btn);
      setTimeout(() => changeGrouping(value), 260);
    });
    return btn;
  };
  const switcher = h('div', { class: 'tax-switch', role: 'group', 'aria-label': t('tax.period') },
    plate, toggle('month'), toggle('year'));
  // Position the plate once the switch is in the page.
  requestAnimationFrame(() => {
    const on = switcher.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on) place(on);
    switcher.classList.add('ready');
  });
  new ResizeObserver(() => {
    const on = switcher.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (on) place(on);
  }).observe(switcher);

  const columns = ['tax.period', 'tax.count', 'income', 'expenses', 'fees', 'tax.net'] as const;
  const head = h('tr', {}, ...columns.map((key, index) =>
    h('th', { scope: 'col', class: index ? 'num' : '' }, t(key))));
  const body = h('tbody', {});
  for (const p of periods) {
    const label = grouping === 'month' ? fmtMonth(p.period) : p.period;
    body.append(h('tr', {},
      h('th', { scope: 'row' }, label,
        p.provisionalRates ? h('span', { class: 'badge warn' }, t('price.provisional')) : null,
        p.net == null ? h('span', { class: 'badge warn' }, t('row.partial')) : null),
      h('td', { class: 'num' }, fmtInt(p.count)),
      ...[p.income, p.expenses, p.fees, p.net].map(n => h('td', { class: 'num' }, fmtFiat(n, currency))),
    ));
  }
  const missing = periods.reduce((n, p) => n + p.missingRates, 0);
  const fallback = periods.reduce((n, p) => n + p.referenceRates, 0);
  const provisional = periods.reduce((n, p) => n + p.provisionalRates, 0);
  const excluded = report.pending + report.undated;
  const exportCsv = () => {
    const filename = `zcash-${currency.toLowerCase()}-${sample ? 'SAMPLE-' : ''}${grouping}-${first}-${last}.xlsx`;
    download(filename, toXlsx(taxSheet(report, getLang(), sample, currency)),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  };
  section.append(
    h('div', { class: 'tax-heading' },
      h('div', {}, title, h('p', { class: 'hint' }, range)),
      switcher,
    ),
    h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-labelledby': 'tax-title' },
      h('table', {}, h('thead', {}, head), body)),
  );
  if (periods.some(p => p.net == null)) {
    const reasons = [t('tax.draft')];
    if (missing) reasons.push(t('tax.missing', { n: plural('row', missing), cur: currency }));
    if (periods.some(p => p.unknownFees)) reasons.push(t('row.feeUnknown'));
    section.append(h('p', { class: 'notice', role: 'status' }, reasons.join(' ')));
  }
  const notes = [sample ? t('tax.sample')
    : currency === 'KZT' ? t('tax.rates') : currency === 'USD' ? t('tax.ratesUsd') : t('tax.ratesFx', { cur: currency })];
  if (provisional) notes.push(t('price.provisionalNote', { n: plural('tx', provisional) }));
  if (fallback) notes.push(t('tax.fallback', { n: plural('tx', fallback) }));
  if (excluded) notes.push(t('tax.excluded', { n: plural('tx', excluded) }));
  section.append(h('div', { class: 'tax-footer' },
    h('p', { class: 'hint' }, notes.join(' ')),
    h('div', { class: 'actions' },
      downloadFx(h('button', { type: 'button', class: 'secondary', onclick: exportCsv }, t('tax.csv'))),
      h('button', { type: 'button', class: 'secondary', onclick: printStatement }, t('tax.pdf')),
    ),
  ));
  return section;
}
