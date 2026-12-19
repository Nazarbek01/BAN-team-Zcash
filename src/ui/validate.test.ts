import { describe, expect, it } from 'vitest';
import { checkBirthday, checkKey, classifyError, estimateHeight, looksLikeSeed, scrub } from './validate';
import { parseRawTxJson } from './import-file';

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
  it('estimates the mainnet tip within a sane range', () => {
    const tip = estimateHeight('main', NOW);
    expect(tip).toBeGreaterThan(3_400_000);
    expect(tip).toBeLessThan(3_800_000);
  });
});

describe('errors', () => {
  it('classifies typical failures', () => {
    expect(classifyError('Failed to fetch')).toBe('network');
    expect(classifyError('This page is not cross-origin isolated (COOP/COEP headers missing)')).toBe('isolation');
    expect(classifyError('WebZjs WASM is not installed in public/webzjs/.')).toBe('wasm');
    expect(classifyError('Invalid UFVK')).toBe('key');
    expect(classifyError('boom')).toBe('generic');
  });
  it('never shows a key or a long hex blob in details', () => {
    const msg = scrub(`bad key ${UFVK} near ${'ab'.repeat(32)}`);
    expect(msg).not.toContain('uview1');
    expect(msg).not.toContain('abab');
  });
});

describe('parseRawTxJson', () => {
  const tx = { txid: 'aa', kind: 'received', amountZat: 5, feeZat: null, height: 1, timestamp: 2, memo: null, pool: 'orchard', status: 'confirmed' };
  it('reads an array of RawTx', () => {
    expect(parseRawTxJson(JSON.stringify([tx]))).toEqual([tx]);
  });
  it('names the bad row and field without echoing values', () => {
    expect(() => parseRawTxJson(JSON.stringify([tx, { ...tx, amountZat: -1 }]))).toThrow('row 2, field "amountZat"');
    expect(() => parseRawTxJson('{oops')).toThrow('not valid JSON');
  });
});
