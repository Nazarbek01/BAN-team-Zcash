import type { Category, Currency, LedgerReport, LedgerRow, MonthTotals, RawTx, Totals } from '../types';
import { FIAT, PROVISIONAL, REFERENCE_FX, validPrice, type DailyPrices } from './prices';

export const ZAT_PER_ZEC = 100_000_000;
export const zatToZec = (zat: number): number => zat / ZAT_PER_ZEC;

export function utcDate(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(0, 10);
}

export function defaultCategory(tx: RawTx): Category {
  if (tx.kind === 'received') return 'income';
  if (tx.kind === 'sent') return 'expense';
  return 'transfer';
}

export interface PricedRow extends LedgerRow {
  /** A missing sender fee on an incoming payment does not affect our books. */
  missingFee: boolean;
  referenceFx: boolean;
  provisionalPrice: boolean;
}

export interface PricedReport extends LedgerReport {
  /** Currency of the *Fiat fields. The *Usd fields are always USD. */
  currency: Currency;
  rows: PricedRow[];
  byMonth: (MonthTotals & Totals)[];
}

// Snapshot quotes have at most four decimals. Multiply in integer units and
// round half a cent away from zero, so refunds and charges cancel exactly.
function fiat(zat: number, price: number | null): number | null {
  if (price == null) return null;
  const scaledPrice = BigInt(Math.round(price * 1_000_000));
  const divisor = BigInt(ZAT_PER_ZEC) * 10_000n;
  const cents = (BigInt(Math.abs(zat)) * scaledPrice + divisor / 2n) / divisor;
  return (zat < 0 ? -Number(cents) : Number(cents)) / 100;
}

function emptyTotals() {
  return {
    incomeZat: 0n, expenseZat: 0n, feesZat: 0n, transfersCount: 0,
    incomeUsd: 0, expenseUsd: 0, feesUsd: 0, missingPrices: 0,
    incomeFiat: 0, expenseFiat: 0, feesFiat: 0, missingFiatPrices: 0,
  };
}

type Accumulator = ReturnType<typeof emptyTotals>;

function add(t: Accumulator, row: PricedRow, amountZat: number, feeZat: number) {
  if (row.category === 'income') {
    t.incomeZat += BigInt(amountZat);
    t.incomeUsd += Math.round((row.amountUsd ?? 0) * 100);
    t.incomeFiat += Math.round((row.amountFiat ?? 0) * 100);
  } else if (row.category === 'expense') {
    t.expenseZat -= BigInt(amountZat);
    t.expenseUsd -= Math.round((row.amountUsd ?? 0) * 100);
    t.expenseFiat -= Math.round((row.amountFiat ?? 0) * 100);
  } else {
    t.transfersCount++;
  }
  t.feesZat += BigInt(feeZat);
  t.feesUsd += Math.round((row.feeUsd ?? 0) * 100);
  t.feesFiat += Math.round((row.feeFiat ?? 0) * 100);
  if (amountZat || feeZat) {
    if (row.priceUsd == null) t.missingPrices++;
    if (row.priceFiat == null) t.missingFiatPrices++;
  }
}

function totals(t: Accumulator): Totals {
  return {
    incomeZec: zatToZec(Number(t.incomeZat)),
    expenseZec: zatToZec(Number(t.expenseZat)),
    feesZec: zatToZec(Number(t.feesZat)),
    netZec: zatToZec(Number(t.incomeZat - t.expenseZat - t.feesZat)),
    transfersCount: t.transfersCount,
    incomeUsd: t.incomeUsd / 100, expenseUsd: t.expenseUsd / 100, feesUsd: t.feesUsd / 100,
    incomeFiat: t.incomeFiat / 100, expenseFiat: t.expenseFiat / 100, feesFiat: t.feesFiat / 100,
    missingPrices: t.missingPrices, missingFiatPrices: t.missingFiatPrices,
  };
}

/** Categories affect the books. Only the original movement and fee affect the wallet. */
export function buildReport(
  txs: RawTx[],
  prices: DailyPrices,
  overrides: Record<string, Category> = {},
  currency: Currency = 'USD',
): PricedReport {
  const fiatTable = currency === 'USD' ? prices[FIAT]?.USD ?? prices : prices[FIAT]?.[currency];
  const live = txs.filter((t) => t.status !== 'expired');
  live.sort((a, b) => Number(a.status === 'pending') - Number(b.status === 'pending')
    || (a.height ?? Infinity) - (b.height ?? Infinity));

  const all = emptyTotals();
  const months = new Map<string, Accumulator>();
  let balance = 0n;
  const rows = live.map((tx): PricedRow => {
    const category = overrides[tx.txid] ?? defaultCategory(tx);
    const fee = tx.feeZat ?? 0;
    const movement = tx.kind === 'internal' ? 0 : tx.amountZat;
    const delta = BigInt(tx.kind === 'sent' ? -movement : movement) - BigInt(fee);
    balance += delta;
    const amount = category === 'income' ? movement : category === 'expense' ? -movement : 0;
    const date = tx.timestamp != null ? utcDate(tx.timestamp) : '';
    const usdPrice = date && prices[date];
    const fiatPrice = date && fiatTable?.[date];
    const usd = validPrice(usdPrice) ? usdPrice : null;
    const local = validPrice(fiatPrice) ? fiatPrice : null;
    const row: PricedRow = {
      txid: tx.txid, date, timestamp: tx.timestamp, category,
      amountZec: zatToZec(amount), feeZec: zatToZec(fee), feeKnown: tx.feeZat != null,
      balanceDeltaZec: zatToZec(Number(delta)), balanceZec: zatToZec(Number(balance)),
      priceUsd: usd, amountUsd: fiat(amount, usd), feeUsd: fiat(fee, usd),
      priceFiat: local, amountFiat: fiat(amount, local), feeFiat: fiat(fee, local),
      memo: tx.memo ?? '', height: tx.height, pool: tx.pool, status: tx.status,
      complete: tx.complete,
      missingFee: tx.kind !== 'received' && tx.feeZat == null,
      referenceFx: currency === 'KZT' && (prices[REFERENCE_FX]?.has(date) ?? false),
      provisionalPrice: prices[PROVISIONAL]?.has(date) ?? false,
    };
    add(all, row, amount, fee);
    if (date) {
      const month = date.slice(0, 7);
      const monthly = months.get(month) ?? emptyTotals();
      add(monthly, row, amount, fee);
      months.set(month, monthly);
    }
    return row;
  });
  const byMonth = [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, values]) => ({ month, ...totals(values) }));
  return { currency, rows, totals: totals(all), byMonth };
}
