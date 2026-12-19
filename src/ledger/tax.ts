import type { NumberFormat, Sheet } from './xlsx';
import type { PricedRow } from './report';

export type Grouping = 'month' | 'year';

export interface TaxPeriod {
  period: string;
  firstDate: string;
  lastDate: string;
  count: number;
  income: number | null;
  expenses: number | null;
  fees: number | null;
  net: number | null;
  missingRates: number;
  unknownFees: number;
  incomplete: number;
  referenceRates: number;
  provisionalRates: number;
}

export interface TaxReport {
  grouping: Grouping;
  periods: TaxPeriod[];
  pending: number;
  undated: number;
}

// Sum the displayed transaction amounts in whole tiyn. Do not turn a missing
// price into a zero or partially value one side of a payment.
function sum(values: (number | null)[]): number | null {
  let tiyn = 0n;
  for (const value of values) {
    if (value == null) return null;
    tiyn += BigInt(Math.round(value * 100));
  }
  return Number(tiyn) / 100;
}

function summarize(period: string, rows: PricedRow[]): TaxPeriod {
  const income = sum(rows.filter(r => r.category === 'income').map(r => r.amountZec ? r.amountFiat : 0));
  const expenses = sum(rows.filter(r => r.category === 'expense').map(r =>
    r.amountZec && r.amountFiat == null ? null : Math.abs(r.amountFiat ?? 0)));
  const unknownFees = rows.filter(r => r.missingFee).length;
  const fees = unknownFees ? null : sum(rows.map(r => r.feeZec ? r.feeFiat : 0));
  const incomplete = rows.filter(r => !r.complete).length;
  const net = incomplete || income == null || expenses == null || fees == null
    ? null : sum([income, -expenses, -fees]);
  const valued = rows.filter(r => r.amountZec || r.feeZec);
  const dates = rows.map(r => r.date).sort();
  return {
    period, firstDate: dates[0], lastDate: dates[dates.length - 1], count: rows.length,
    income, expenses, fees, net, incomplete, unknownFees,
    missingRates: valued.filter(r => r.priceFiat == null).length,
    referenceRates: valued.filter(r => r.referenceFx).length,
    provisionalRates: valued.filter(r => r.provisionalPrice).length,
  };
}

/** Group the currently selected ledger rows by their UTC block date. */
export function buildTaxReport(rows: PricedRow[], grouping: Grouping): TaxReport {
  const groups = new Map<string, PricedRow[]>();
  let pending = 0;
  let undated = 0;
  for (const row of rows) {
    if (row.status === 'pending') pending++;
    if (row.status !== 'confirmed') continue;
    if (!row.date) {
      undated++;
      continue;
    }
    const period = row.date.slice(0, grouping === 'year' ? 4 : 7);
    const group = groups.get(period) ?? [];
    group.push(row);
    groups.set(period, group);
  }
  const periods = [...groups].sort(([a], [b]) => a.localeCompare(b))
    .map(([period, group]) => summarize(period, group));
  return { grouping, periods, pending, undated };
}

// Keep the journal CSV contract separate. Excel's decimal comma locales use
// semicolons. Numeric year and month columns avoid date auto-conversion.
const headers = {
  ru: ['Год', 'Месяц', 'Первая операция UTC', 'Последняя операция UTC', 'Операции',
    'Доход KZT', 'Расходы KZT', 'Комиссии KZT', 'Итого KZT', 'Неполные строки',
    'Без курса', 'Комиссия неизвестна', 'Справочный курс', 'Пример', 'Предварительный курс'],
  en: ['Year', 'Month', 'First transaction UTC', 'Last transaction UTC', 'Transactions',
    'Income KZT', 'Expenses KZT', 'Fees KZT', 'Net KZT', 'Incomplete rows',
    'Missing rates', 'Unknown fees', 'Reference rates', 'Sample', 'Provisional rates'],
};

export function toTaxCsv(report: TaxReport, lang: keyof typeof headers, sample = false, currency = 'KZT'): string {
  const delimiter = lang === 'en' ? ',' : ';';
  const money = (value: number | null) => value == null ? ''
    : value.toFixed(2).replace('.', lang === 'en' ? '.' : ',');
  const lines = [headers[lang].map((name) => name.replace(/ KZT$/, ` ${currency}`)).join(delimiter)];
  for (const row of report.periods) {
    const [year, month] = row.period.split('-');
    lines.push([
      year, month, row.firstDate, row.lastDate, row.count,
      money(row.income), money(row.expenses), money(row.fees), money(row.net),
      row.incomplete, row.missingRates, row.unknownFees, row.referenceRates, sample ? 'SAMPLE' : '',
      row.provisionalRates,
    ].join(delimiter));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

/** The same table as toTaxCsv, as an Excel sheet: real numbers, opens in columns in any locale. */
export function taxSheet(report: TaxReport, lang: keyof typeof headers, sample = false, currency = 'KZT'): Sheet {
  const names = headers[lang].map((name) => name.replace(/ KZT$/, ` ${currency}`));
  const money = (v: number | null) => v == null ? null : Number(v.toFixed(2));
  const rows = report.periods.map((row) => {
    const [year, month] = row.period.split('-');
    return [
      Number(year), month ? Number(month) : null, row.firstDate, row.lastDate, row.count,
      money(row.income), money(row.expenses), money(row.fees), money(row.net),
      row.incomplete, row.missingRates, row.unknownFees, row.referenceRates, sample ? (lang === 'ru' ? 'Пример' : 'Sample') : '',
      row.provisionalRates,
    ];
  });
  const formats: NumberFormat[] = ['int', 'int', 'text', 'text', 'int', 'money', 'money', 'money', 'money',
    'int', 'int', 'int', 'int', 'text', 'int'];
  const sum = (pick: (p: TaxReport['periods'][number]) => number | null) =>
    report.periods.some((p) => pick(p) == null) ? null : money(report.periods.reduce((n, p) => n + (pick(p) ?? 0), 0));
  const total = [lang === 'en' ? 'Total' : 'Итого', null, null, null,
    report.periods.reduce((n, p) => n + p.count, 0),
    sum((p) => p.income), sum((p) => p.expenses), sum((p) => p.fees), sum((p) => p.net)];
  return {
    name: lang === 'en' ? 'Tax summary' : 'Налоговая сводка', headers: names, formats, rows, total,
    widths: names.map((n) => Math.max(10, Math.min(24, n.length + 3))),
  };
}
