import { describe, expect, it } from 'vitest';
import { parseNbkUsd, updateDays } from './price-snapshot.mjs';

const candle = (day, close) => [Date.parse(day) / 1000, '', '', '', String(close)];
const previousDay = '2026-12-18';
const saturday = '2026-12-19';
const sunday = '2026-12-20';
const official = new Map([[previousDay, 464.16], [saturday, 463.02], [sunday, 463.02]]);

describe('snapshot updates', () => {
  it('uses the current candle provisionally and never invents a future close', () => {
    const now = '2026-12-19T09:00:00.000Z';
    const { days } = updateDays({}, [candle(previousDay, 674.44), candle(saturday, 685.64)],
      official, new Map(), now);
    expect(days[previousDay]).toEqual({ usd: 674.44, kzt: 313048.0704 });
    expect(days[saturday]).toEqual({
      usd: 685.64, kzt: 317465.0328, provisional: true, usdAsOf: now,
    });
    expect(days[sunday]).toBeUndefined();
  });

  it('replaces the Saturday quote with the close and creates the Sunday quote on Sunday', () => {
    const previous = { [saturday]: { usd: 685.64, kzt: 317465.0328, provisional: true } };
    const { days } = updateDays(previous, [candle(saturday, 690), candle(sunday, 700)],
      official, new Map(), '2026-12-20T05:00:00.000Z');
    expect(days[saturday]).toEqual({ usd: 690, kzt: 319483.8 });
    expect(days[sunday]).toMatchObject({ usd: 700, kzt: 324114, provisional: true });
  });

  it('does not substitute the previous day or a reference rate for a missing official rate without marking it', () => {
    const { days } = updateDays({}, [candle(saturday, 680), candle(sunday, 700)],
      new Map([[previousDay, 464.16]]), new Map([[sunday, 464.06]]), '2026-12-20T05:00:00.000Z');
    expect(days[saturday]).toEqual({ usd: 680, kzt: null });
    expect(days[sunday]).toMatchObject({ kzt: 324842, fxSource: 'Frankfurter', provisional: true });
  });
});

describe('NBK daily XML', () => {
  const rss = '<rates><date>19.12.2026</date><item><title>USD</title><description>463.02</description><quant>1</quant></item></rates>';
  it('validates the requested date and extracts USD specifically', () => {
    expect(parseNbkUsd(rss, saturday)).toBe(463.02);
    expect(parseNbkUsd(rss, sunday)).toBeNull();
    expect(parseNbkUsd(rss.replace('USD', 'EUR'), saturday)).toBeNull();
    expect(parseNbkUsd(rss.replace('463.02', '0'), saturday)).toBeNull();
  });
});
