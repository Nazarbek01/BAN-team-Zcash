import { describe, expect, it } from 'vitest';
import type { RawTx } from '../types';
import { applyEnhanced, chainError } from './webzjs';
import { classifyError } from '../ui/validate';

// Compact-scan view of a payment of 0.025 with 0.07498 change: looks like income.
const compact: RawTx = {
  txid: '0144', kind: 'received', amountZat: 9_998_000, feeZat: null, height: 4761796,
  timestamp: 1797668732, memo: null, pool: 'ironwood', status: 'confirmed',
};

describe('applyEnhanced', () => {
  it('turns change-only compact rows into the real payment', () => {
    const r = applyEnhanced(compact, {
      txid: '0144', kind: 'sent', amount: 2_500_000n, fee: 2_000n, memo: 'Оплата за дизайн',
    });
    expect(r).toMatchObject({ kind: 'sent', amountZat: 2_500_000, feeZat: 2_000, memo: 'Оплата за дизайн', complete: true });
    expect(r.height).toBe(4761796);
  });
  it('never attaches a fee to income', () => {
    const r = applyEnhanced(compact, { txid: '0144', kind: 'received', amount: 12_500_000, fee: 5 });
    expect(r.feeZat).toBeNull();
  });
  it('marks rows without enhancement as incomplete', () => {
    expect(applyEnhanced(compact, undefined)).toMatchObject({ kind: 'received', complete: false });
  });
});

describe('chainError', () => {
  const key = 'uviewtest1' + 'q'.repeat(80);
  it('maps a bad key to a key error without echoing the key', () => {
    const err = chainError('key', `Error attempting to decode key: ${key}`);
    expect(classifyError(err.message)).toBe('key');
    expect(err.message).not.toContain('uviewtest1q');
  });
  it('maps an unreachable server to a network error', () => {
    expect(classifyError(chainError('tip', 'TypeError: Failed to fetch').message)).toBe('network');
    expect(classifyError(chainError('sync', 'Error returned from GRPC server: transport error').message)).toBe('network');
  });
  it('keeps the original error as cause', () => {
    const inner = new Error('boom');
    expect(chainError('history', inner).cause).toBe(inner);
  });
});
