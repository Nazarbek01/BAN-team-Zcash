// Run with Node 18+ before deployment: node src/ledger/update-fx.mjs
// Downloads daily USD -> EUR, GBP, RUB, ... rates for the dates covered by
// public/prices/zec-daily.json. Only this maintenance script contacts the provider.
// No wallet data is used. The site itself reads the static file.
import { readFile, rename, writeFile } from 'node:fs/promises';
import { buildFxDays, FX_CURRENCIES } from './fx-snapshot.mjs';

const folder = new URL('../../public/prices/', import.meta.url);
const zec = JSON.parse(await readFile(new URL('zec-daily.json', folder), 'utf8'));
const dates = Object.keys(zec.days).sort();
const from = dates[0];
const to = dates.at(-1);

// Start a week early so the first weekend can reuse Friday's rate.
const start = new Date(`${from}T00:00:00Z`);
start.setUTCDate(start.getUTCDate() - 7);
const url = 'https://api.frankfurter.dev/v2/rates?base=USD'
  + `&quotes=${FX_CURRENCIES.join(',')}&from=${start.toISOString().slice(0, 10)}&to=${to}`;
const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
if (!response.ok) throw new Error(`frankfurter HTTP ${response.status}`);
const rows = await response.json();
const days = buildFxDays(rows, from, to);
const missing = FX_CURRENCIES.filter(c => !days[to]?.[c]);
if (missing.length) throw new Error(`No ${missing.join(', ')} rate for ${to}. Snapshot not updated.`);

const snapshot = {
  source: 'Frankfurter (api.frankfurter.dev) daily reference rates, base USD. '
    + 'Weekends and holidays reuse the last published rate. ZEC/X = ZEC/USD close × USD/X of the same UTC day.',
  base: 'USD',
  currencies: FX_CURRENCIES,
  days,
};
const destination = new URL('fx-daily.json', folder);
const temporary = new URL(`fx-daily.${process.pid}.tmp`, folder);
await writeFile(temporary, JSON.stringify(snapshot) + '\n');
await rename(temporary, destination);
console.log(`${from} to ${to}: ${Object.keys(days).length} days, ${FX_CURRENCIES.join(' ')}.`);
