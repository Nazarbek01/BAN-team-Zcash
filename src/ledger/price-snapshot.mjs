export const utcDay = seconds => new Date(seconds * 1000).toISOString().slice(0, 10);
const positive = value => typeof value === 'number' && Number.isFinite(value) && value > 0;

/** The NBK publishes official rates by calendar date, including weekends. */
export function parseNbkUsd(xml, day) {
  const requested = day.split('-').reverse().join('.');
  if (xml.match(/<date>\s*([^<]+?)\s*<\/date>/)?.[1] !== requested) return null;
  const item = (xml.match(/<item>[\s\S]*?<\/item>/g) ?? [])
    .find(block => /<title>\s*USD\s*<\/title>/.test(block));
  const rate = Number(item?.match(/<description>\s*([^<]+?)\s*<\/description>/)?.[1]);
  const units = Number(item?.match(/<quant>\s*([^<]+?)\s*<\/quant>/)?.[1]);
  return positive(rate) && positive(units) ? rate / units : null;
}

/** Kraken's final candle contains the last traded quote, not the daily close. */
export function updateDays(previous, candles, official, reference, asOf) {
  if (!candles.length) throw new Error('Kraken returned no candles.');
  const today = asOf.slice(0, 10);
  const days = { ...previous };
  let matches = 0;
  for (const [index, [time, , , , close]] of candles.entries()) {
    const day = utcDay(time);
    if (day > today) continue;
    const usd = Number(close);
    if (!positive(usd)) throw new Error(`Bad USD price for ${day}`);
    const provisional = index === candles.length - 1;
    // A delayed provider response must not replace a final close with a live quote.
    if (provisional && days[day] && !days[day].provisional) continue;
    const nbk = official.get(day);
    const rate = nbk ?? reference.get(day);
    if (rate == null) {
      // Preserve a previously published same-day KZT value, if available.
      if (days[day]?.kzt != null) continue;
      days[day] = { usd, kzt: null };
    } else {
      if (!positive(rate)) throw new Error(`Bad KZT rate for ${day}`);
      days[day] = { usd, kzt: Number((usd * rate).toFixed(4)) };
      if (nbk == null) days[day].fxSource = 'Frankfurter';
      matches++;
    }
    if (provisional) {
      days[day].provisional = true;
      days[day].usdAsOf = asOf;
    }
  }
  return { days, matches };
}
