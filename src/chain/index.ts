import type { Network, Scanner } from '../types';
export { LIGHTWALLETD_URL } from './config';
import { mockScanner } from './mock';
import { webzjsScanner } from './webzjs';

export type ScannerKind = 'sample' | 'webzjs';

export function getScanner(kind: ScannerKind): Scanner {
  return kind === 'webzjs' ? webzjsScanner : mockScanner;
}

/** Rough key check before we spend time loading WASM. */
export function detectNetwork(ufvk: string): Network | null {
  const k = ufvk.trim();
  if (k.startsWith('uviewtest1')) return 'test';
  if (k.startsWith('uview1')) return 'main';
  return null;
}
