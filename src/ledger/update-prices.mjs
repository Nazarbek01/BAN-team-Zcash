// Run with Node 18+ before deployment: node src/ledger/update-prices.mjs
// Only this maintenance script contacts providers. No wallet data is used.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { parseNbkUsd, updateDays, utcDay } from './price-snapshot.mjs';

const folder = new URL('../../public/prices/', import.meta.url);
const destination = new URL('zec-daily.json', folder);
const temporary = new URL(`zec-daily.${process.pid}.tmp`, folder);

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${new URL(url).hostname} HTTP ${response.status}`);
  return response.json();
}

const kraken = await download('https://api.kraken.com/0/public/OHLC?pair=ZECUSD&interval=1440');
if (kraken.error?.length) throw new Error(kraken.error.join(', '));
// Include the current candle, recording that its quote is provisional.
const candles = kraken.result.XZECZUSD;
const asOf = new Date().toISOString();
const from = utcDay(candles[0][0]);
const to = utcDay(candles.at(-1)[0]);
const url = `https://api.frankfurter.dev/v2/rates?base=USD&quotes=KZT&from=${from}&to=${to}`;
const [official, reference] = await Promise.all([download(url + '&providers=NBK'), download(url)]);
const nbk = new Map(official.map((row) => [row.date, row.rate]));
const fallback = new Map(reference.map((row) => [row.date, row.rate]));
if (!nbk.size) throw new Error('Missing NBK series. Snapshot not updated.');

// Frankfurter's NBK feed may omit the most recent weekend/holiday dates.
// Retrieve the dated official publication directly for recent gaps.
for (const candle of candles.slice(-7)) {
  const day = utcDay(candle[0]);
  if (nbk.has(day) || day > asOf.slice(0, 10)) continue;
  const date = day.split('-').reverse().join('.');
  try {
    const response = await fetch(`https://nationalbank.kz/rss/get_rates.cfm?fdate=${date}`, {
      signal: AbortSignal.timeout(15000),
    });
    const rate = response.ok ? parseNbkUsd(await response.text(), day) : null;
    if (rate != null) nbk.set(day, rate);
  } catch { /* A same-day Frankfurter reference is the existing fallback. */ }
}

let days = {};
try {
  days = JSON.parse(await readFile(destination, 'utf8')).days;
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const updated = updateDays(days, candles, nbk, fallback, asOf);
const { matches } = updated;
if (!matches) throw new Error('No matching USD/KZT rates. Snapshot not updated.');

const snapshot = {
  usd: 'Kraken ZEC/USD daily close (UTC). provisional=true means last trade as of usdAsOf.',
  kzt: 'ZEC/USD × same-day USD/KZT. National Bank of Kazakhstan via Frankfurter or official NBK RSS; Frankfurter blended rate where flagged.',
  days: updated.days,
};
await mkdir(folder, { recursive: true });
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n');
await rename(temporary, destination);
console.log(`${from} to ${to}: ${candles.length} USD closes, ${matches} KZT prices.`);
