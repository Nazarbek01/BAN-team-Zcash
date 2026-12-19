import type {
  Category, LedgerReport, LedgerRow, MonthTotals, PriceTable, RawTx, Totals,
} from '../types';

export const ZAT_PER_ZEC = 100_000_000;

export const zatToZec = (zat: number): number => zat / ZAT_PER_ZEC;

/** UTC "YYYY-MM-DD" for a unix timestamp in seconds. */
export function utcDate(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(0, 10);
}

/** Default category derived from what the chain tells us. */
export function defaultCategory(tx: RawTx): Category {
  if (tx.kind === 'received') return 'income';
  if (tx.kind === 'sent') return 'expense';
  return 'transfer';
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const round8 = (n: number) => Math.round(n * 1e8) / 1e8;

/**
 * Builds the accountant view.
 * - Expired transactions are dropped (they never happened on chain).
 * - Rows are sorted oldest first so the running balance makes sense; pending last.
 * - `overrides` lets the user re-categorise a tx (e.g. a refund marked as transfer).
 */
export function buildReport(
  txs: RawTx[],
  prices: PriceTable,
  overrides: Record<string, Category> = {},
): LedgerReport {
  const live = txs.filter((t) => t.status !== 'expired');
  live.sort((a, b) => (a.height ?? Infinity) - (b.height ?? Infinity));

  let balance = 0;
  const rows: LedgerRow[] = live.map((tx) => {
    const category = overrides[tx.txid] ?? defaultCategory(tx);
    const amount = zatToZec(tx.amountZat);
    const fee = zatToZec(tx.feeZat ?? 0);

    // Effect on the balance comes from what really happened on chain (kind),
    // the category only changes how it is reported.
    const chainDelta =
      tx.kind === 'received' ? amount : tx.kind === 'sent' ? -amount : 0;
    const balanceDelta = round8(chainDelta - fee);
    balance = round8(balance + balanceDelta);

    const amountSigned =
      category === 'income' ? Math.abs(chainDelta)
        : category === 'expense' ? -Math.abs(chainDelta)
          : 0;

    const date = tx.timestamp != null ? utcDate(tx.timestamp) : '';
    const price = date && prices[date] != null ? prices[date] : null;

    return {
      txid: tx.txid,
      date,
      timestamp: tx.timestamp,
      category,
      amountZec: round8(amountSigned),
      feeZec: fee,
      balanceDeltaZec: balanceDelta,
      balanceZec: balance,
      priceUsd: price,
      amountUsd: price != null ? round2(amountSigned * price) : null,
      feeUsd: price != null ? round2(fee * price) : null,
      memo: tx.memo ?? '',
      height: tx.height,
      pool: tx.pool,
      status: tx.status,
    };
  });

  return { rows, totals: totals(rows), byMonth: byMonth(rows) };
}

function totals(rows: LedgerRow[]): Totals {
  const t: Totals = {
    incomeZec: 0, expenseZec: 0, feesZec: 0, transfersCount: 0, netZec: 0,
    incomeUsd: 0, expenseUsd: 0, feesUsd: 0, missingPrices: 0,
  };
  for (const r of rows) {
    if (r.category === 'income') t.incomeZec += r.amountZec;
    if (r.category === 'expense') t.expenseZec += -r.amountZec;
    if (r.category === 'transfer') t.transfersCount++;
    t.feesZec += r.feeZec;
    if (r.priceUsd == null) {
      if (r.amountZec !== 0 || r.feeZec !== 0) t.missingPrices++;
      continue;
    }
    if (r.category === 'income') t.incomeUsd += r.amountUsd ?? 0;
    if (r.category === 'expense') t.expenseUsd += -(r.amountUsd ?? 0);
    t.feesUsd += r.feeUsd ?? 0;
  }
  t.incomeZec = round8(t.incomeZec);
  t.expenseZec = round8(t.expenseZec);
  t.feesZec = round8(t.feesZec);
  t.netZec = round8(t.incomeZec - t.expenseZec - t.feesZec);
  t.incomeUsd = round2(t.incomeUsd);
  t.expenseUsd = round2(t.expenseUsd);
  t.feesUsd = round2(t.feesUsd);
  return t;
}

function byMonth(rows: LedgerRow[]): MonthTotals[] {
  const map = new Map<string, MonthTotals>();
  for (const r of rows) {
    if (!r.date) continue;
    const month = r.date.slice(0, 7);
    const m = map.get(month) ?? {
      month, incomeZec: 0, expenseZec: 0, feesZec: 0, incomeUsd: 0, expenseUsd: 0,
    };
    if (r.category === 'income') {
      m.incomeZec += r.amountZec;
      m.incomeUsd += r.amountUsd ?? 0;
    } else if (r.category === 'expense') {
      m.expenseZec += -r.amountZec;
      m.expenseUsd += -(r.amountUsd ?? 0);
    }
    m.feesZec += r.feeZec;
    map.set(month, m);
  }
  return [...map.values()]
    .map((m) => ({
      ...m,
      incomeZec: round8(m.incomeZec), expenseZec: round8(m.expenseZec), feesZec: round8(m.feesZec),
      incomeUsd: round2(m.incomeUsd), expenseUsd: round2(m.expenseUsd),
    }))
    .sort((a, b) => a.month.localeCompare(b.month));
}
