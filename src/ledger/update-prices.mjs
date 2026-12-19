// Run with Node 18+ before deployment: node src/ledger/update-prices.mjs
// Only this maintenance script contacts providers. No wallet data is used.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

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
// Kraken's last candle is still open. Keep the previous snapshot's older history.
const candles = kraken.result.XZECZUSD.slice(0, -1);
const date = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);
const from = date(candles[0][0]);
const to = date(candles.at(-1)[0]);
const url = `https://api.frankfurter.dev/v2/rates?base=USD&quotes=KZT&from=${from}&to=${to}`;
const [official, reference] = await Promise.all([download(url + '&providers=NBK'), download(url)]);
const nbk = new Map(official.map((row) => [row.date, row.rate]));
const fallback = new Map(reference.map((row) => [row.date, row.rate]));
if (!nbk.size) throw new Error('Missing NBK series. Snapshot not updated.');

let days = {};
try {
  days = JSON.parse(await readFile(destination, 'utf8')).days;
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
let matches = 0;
for (const [time, , , , close] of candles) {
  const day = date(time);
  const usd = Number(close);
  const rate = nbk.get(day) ?? fallback.get(day);
  if (!Number.isFinite(usd) || usd <= 0) throw new Error(`Bad USD price for ${day}`);
  if (rate == null) {
    // Do not use a different day's FX rate or drop a previously published pair.
    days[day] ??= { usd, kzt: null };
    continue;
  }
  if (!Number.isFinite(rate) || rate <= 0) throw new Error(`Bad KZT rate for ${day}`);
  days[day] = { usd, kzt: Number((usd * rate).toFixed(4)) };
  if (!nbk.has(day)) days[day].fxSource = 'Frankfurter';
  matches++;
}
if (!matches) throw new Error('No matching USD/KZT rates. Snapshot not updated.');

const snapshot = {
  usd: 'Kraken ZEC/USD daily close (UTC)',
  kzt: 'ZEC/USD × same-day USD/KZT via Frankfurter. National Bank of Kazakhstan (NBK) or, where flagged, Frankfurter blended rate.',
  days,
};
await mkdir(folder, { recursive: true });
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n');
await rename(temporary, destination);
console.log(`${from} to ${to}: ${candles.length} USD closes, ${matches} KZT prices.`);
