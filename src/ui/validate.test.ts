import { describe, expect, it } from 'vitest';
import {
  checkBirthday, checkKey, classifyError, estimateHeight, estimateTime, looksLikeSeed, MIN_BIRTHDAY, parseHeight, scrub,
} from './validate';
import { ImportScanner } from '../chain/import';

const UFVK = `uview1${'q'.repeat(300)}`;
const NOW = Date.UTC(2026, 11, 19) / 1000;

describe('checkKey', () => {
  it('accepts mainnet and testnet UFVKs and trims spaces and line breaks', () => {
    expect(checkKey(`  ${UFVK.slice(0, 50)}\n${UFVK.slice(50)}  `)).toEqual({ ok: true, ufvk: UFVK, network: 'main' });
    expect(checkKey(`uviewtest1${'p'.repeat(300)}`)).toMatchObject({ ok: true, network: 'test' });
  });
  it('rejects uivk, old Sapling keys, spending keys and junk with a specific message', () => {
    expect(checkKey(`uivk1${'q'.repeat(200)}`)).toMatchObject({ ok: false, error: 'err.keyIvk' });
    expect(checkKey(`zxviews1${'q'.repeat(200)}`)).toMatchObject({ ok: false, error: 'err.keySapling' });
    expect(checkKey(`secret-extended-key-main1${'q'.repeat(200)}`)).toMatchObject({ ok: false, error: 'err.keySpend', clear: true });
    expect(checkKey('hello')).toMatchObject({ ok: false, error: 'err.keyFormat' });
    expect(checkKey('')).toMatchObject({ ok: false, error: 'err.keyEmpty' });
    expect(checkKey('uview1abc')).toMatchObject({ ok: false, error: 'err.keyShort' });
  });
  it('treats a seed phrase as dangerous and asks to clear it', () => {
    const seed = 'abandon ability able about above absent absorb abstract absurd abuse access accident';
    expect(looksLikeSeed(seed)).toBe(true);
    expect(checkKey(seed)).toMatchObject({ ok: false, error: 'err.seed', clear: true });
    expect(looksLikeSeed('Invoice 101 for the logo')).toBe(false);
  });
  it('catches a seed pasted with commas, semicolons or numbering (M-35)', () => {
    const w = 'abandon ability able about above absent absorb abstract absurd abuse access accident'.split(' ');
    expect(looksLikeSeed(w.join(', '))).toBe(true);
    expect(looksLikeSeed(w.join(';'))).toBe(true);
    expect(looksLikeSeed(w.map((x, i) => `${i + 1}. ${x}`).join(' '))).toBe(true);
    expect(looksLikeSeed(w.map((x, i) => `${i + 1}) ${x}`).join('\n'))).toBe(true);
    expect(looksLikeSeed(w.slice(0, 11).join(' '))).toBe(true); // one word missing is still a seed
    expect(looksLikeSeed(w.slice(0, 6).join(' '))).toBe(false);
    expect(checkKey(w.join(', '))).toMatchObject({ error: 'err.seed', clear: true });
  });
  it('accepts a key pasted with quotes, backticks or a label', () => {
    for (const s of [`"${UFVK}"`, `'${UFVK}'`, `\`${UFVK}\``, `ufvk:${UFVK}`, `UFVK: ${UFVK}`, `«${UFVK}»`]) {
      expect(checkKey(s)).toEqual({ ok: true, ufvk: UFVK, network: 'main' });
    }
  });
  it('distinguishes a damaged key from a truncated or uppercase paste', () => {
    expect(checkKey(UFVK.toUpperCase())).toEqual({ ok: true, ufvk: UFVK, network: 'main' });
    expect(checkKey(UFVK + 'Q')).toMatchObject({ error: 'err.keyChars' });
    expect(checkKey(UFVK + 'i')).toMatchObject({ error: 'err.keyChars' });
    expect(classifyError('Failed to decode compact block')).toBe('generic');
  });
});

describe('checkBirthday', () => {
  it('accepts heights from Sapling activation up to about the current tip', () => {
    expect(checkBirthday('419200', 'main', NOW)).toEqual({ ok: true, height: 419200 });
    expect(checkBirthday('3 000 000', 'main', NOW)).toEqual({ ok: true, height: 3_000_000 });
  });
  it('rejects empty, non-numeric, too low and future heights', () => {
    expect(checkBirthday('', 'main', NOW)).toMatchObject({ error: 'err.bdEmpty' });
    expect(checkBirthday('12a', 'main', NOW)).toMatchObject({ error: 'err.bdNumber' });
    expect(checkBirthday('-5', 'main', NOW)).toMatchObject({ error: 'err.bdNumber' });
    expect(checkBirthday('419199', 'main', NOW)).toMatchObject({ error: 'err.bdLow' });
    expect(checkBirthday('99999999', 'main', NOW)).toMatchObject({ error: 'err.bdHigh' });
  });
  it('uses the Sapling height of each network (M-34)', () => {
    expect(MIN_BIRTHDAY).toEqual({ main: 419_200, test: 280_000 });
    expect(checkBirthday('300000', 'test', NOW)).toEqual({ ok: true, height: 300_000 });
    expect(checkBirthday('279999', 'test', NOW)).toMatchObject({ error: 'err.bdLow', vars: { min: 280_000 } });
    expect(checkBirthday('300000', 'main', NOW)).toMatchObject({ error: 'err.bdLow', vars: { min: 419_200 } });
  });
  it('strips only real thousands separators', () => {
    expect(parseHeight('2 800 000')).toBe(2_800_000);
    expect(parseHeight('2,800,000')).toBe(2_800_000);
    expect(parseHeight('2\u2009800\u2009000')).toBe(2_800_000);
    expect(parseHeight('3600000.5')).toBeNull();
    expect(parseHeight('1e6')).toBeNull();
    expect(parseHeight('28,00,000')).toBeNull();
    expect(checkBirthday('3600000.5', 'main', NOW)).toMatchObject({ error: 'err.bdNumber' });
    expect(checkBirthday('1e6', 'main', NOW)).toMatchObject({ error: 'err.bdNumber' });
  });
  it('dates pre-Blossom heights with 150 s blocks', () => {
    // Blossom activated at 653 600 on 2019-12-11; Sapling (419 200) on 2018-10-28.
    const blossom = estimateTime('main', 653_600);
    expect(Math.abs(blossom - Date.UTC(2019, 11, 11) / 1000)).toBeLessThan(20 * 86_400);
    const sapling = estimateTime('main', 419_200);
    expect(Math.abs(sapling - Date.UTC(2018, 9, 28) / 1000)).toBeLessThan(30 * 86_400);
    expect(Math.abs(estimateHeight('main', sapling) - 419_200)).toBeLessThan(2);
  });
  it('estimates the mainnet tip within a sane range', () => {
    const tip = estimateHeight('main', NOW);
    expect(tip).toBeGreaterThan(3_400_000);
    expect(tip).toBeLessThan(3_800_000);
  });
  it('accepts recent post-NU7 birthdays (25 s blocks)', () => {
    const dec19 = Date.UTC(2026, 11, 19, 9) / 1000;
    expect(checkBirthday('3692000', 'main', dec19)).toMatchObject({ ok: true });
    expect(checkBirthday('4761683', 'test', dec19)).toMatchObject({ ok: true });
    expect(Math.abs(estimateHeight('main', dec19) - 3_692_608)).toBeLessThan(500);
    // pre-NU7: NU6 activation 2 726 400 was on 2024-11-23
    expect(Math.abs(estimateHeight('main', Date.UTC(2024, 10, 23) / 1000) - 2_726_400)).toBeLessThan(15_000);
  });
});

describe('errors', () => {
  it('classifies typical failures', () => {
    expect(classifyError('Failed to fetch')).toBe('network');
    expect(classifyError('This page is not cross-origin isolated (COOP/COEP headers missing)')).toBe('isolation');
    expect(classifyError('WebZjs WASM is not installed in public/webzjs/.')).toBe('wasm');
    expect(classifyError('Invalid UFVK')).toBe('key');
    expect(classifyError('boom')).toBe('generic');
    expect(classifyError('Birthday height 9999999 is above the current chain height 4761800. Use the block height when the wallet was created.')).toBe('birthday');
    expect(classifyError('grpc: birthday height is above the current chain height')).toBe('birthday');
  });
  it('a WASM download that failed is the network, a missing build is wasm (M-12)', () => {
    const msg = 'WebZjs WASM is not installed in public/webzjs/.';
    expect(classifyError(msg, { cause: 'TypeError: Failed to fetch dynamically imported module: /webzjs/webzjs_wallet.js' })).toBe('network');
    expect(classifyError(msg, { cause: 'Importing a module script failed.' })).toBe('network');
    expect(classifyError(msg, { online: false })).toBe('network');
    expect(classifyError(msg, { cause: '', online: true })).toBe('wasm');
  });
  it('never shows a key or a long hex blob in details', () => {
    const msg = scrub(`bad key ${UFVK} near ${'ab'.repeat(32)}`);
    expect(msg).not.toContain('uview1');
    expect(msg).not.toContain('abab');
  });
});

describe('file picker', () => {
  const tx = { txid: 'aa'.repeat(32), kind: 'received', amountZat: 5, feeZat: null, height: 1, timestamp: 2, memo: null, pool: 'orchard', status: 'confirmed', complete: false };
  it('retains the completeness flag', async () => {
    expect(await new ImportScanner(new Blob([JSON.stringify([tx])])).scan()).toEqual([tx]);
  });
  it('rejects an unrecognized status instead of assuming confirmation', async () => {
    const json = JSON.stringify([tx, { ...tx, txid: 'bb'.repeat(32), status: 'bad' }]);
    await expect(new ImportScanner(json).scan()).rejects.toMatchObject({ row: 2, field: 'status' });
  });
});
