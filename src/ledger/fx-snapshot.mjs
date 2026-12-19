// Pure helpers for public/prices/fx-daily.json (USD -> other fiat currencies).
// Kept separate from the ZEC/USD + KZT snapshot so the two updaters never overwrite each other.

/** Fiat currencies offered in the picker besides USD and KZT (KZT comes from the NBK snapshot). */
export const FX_CURRENCIES = ['EUR', 'GBP', 'RUB', 'UAH', 'TRY', 'INR', 'BRL', 'CNY', 'JPY'];

const positive = value => typeof value === 'number' && Number.isFinite(value) && value > 0;

function nextDay(day) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Build {date: {EUR: 0.93, ...}} for every calendar day from `from` to `to`.
 * Central banks publish on business days only, so weekends and holidays use the
 * last published rate (the usual accounting convention), never a future one.
 */
export function buildFxDays(rows, from, to, currencies = FX_CURRENCIES) {
  const published = new Map();
  for (const { date, quote, rate } of rows) {
    if (!currencies.includes(quote) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (!positive(rate)) throw new Error(`Bad ${quote} rate for ${date}`);
    const day = published.get(date) ?? {};
    day[quote] = rate;
    published.set(date, day);
  }
  const days = {};
  const last = {};
  for (let day = from; day <= to; day = nextDay(day)) {
    Object.assign(last, published.get(day));
    const known = currencies.filter(c => last[c] != null);
    if (known.length) days[day] = Object.fromEntries(known.map(c => [c, last[c]]));
  }
  return days;
}
