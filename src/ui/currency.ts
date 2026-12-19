import type { Currency } from '../types';
import { CURRENCIES, isCurrency } from '../ledger/prices';

const KEY = 'zl.currency';

/** Remembered choice; USD when nothing (or something unknown) is stored. */
export function getCurrency(): Currency {
  try {
    const saved = localStorage.getItem(KEY);
    if (isCurrency(saved)) return saved;
  } catch { /* storage disabled */ }
  return 'USD';
}

export function setCurrency(code: Currency): void {
  try { localStorage.setItem(KEY, code); } catch { /* storage disabled */ }
}

export { CURRENCIES };
