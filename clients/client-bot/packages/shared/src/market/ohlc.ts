export interface OhlcBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  ticks: number;
}

export const CANDLE_INTERVALS: Record<string, number> = {
  '5s': 5_000,
  '15s': 15_000,
  '30s': 30_000,
  '1m': 60_000,
  '3m': 180_000,
  '5m': 300_000,
  '15m': 900_000,
  '30m': 1_800_000,
  '1h': 3_600_000,
};

function hashSymbol(symbol: string): number {
  let hash = 2166136261;
  for (const char of symbol) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable candle window that ends on the club quote, same idea as the pair signal. */
export function quoteCandleWindow(symbol: string, price: number, intervalMs: number, count = 80): OhlcBar[] {
  const rand = mulberry32(hashSymbol(symbol));
  const stepSec = Math.max(1, Math.round(intervalMs / 1000));
  const end = Math.floor(Date.now() / 1000);
  const changes: number[] = [];
  for (let i = 0; i < count; i += 1) changes.push((rand() - 0.48) * price * 0.0016);
  const closes: number[] = new Array(count);
  closes[count - 1] = price;
  for (let i = count - 2; i >= 0; i -= 1) closes[i] = (closes[i + 1] ?? price) - (changes[i + 1] ?? 0);
  return closes.map((close, index) => {
    const open = index === 0 ? close : (closes[index - 1] ?? close);
    const wick = Math.abs(price) * 0.00035 * (0.35 + rand());
    return {
      time: end - (count - 1 - index) * stepSec,
      open,
      high: Math.max(open, close) + wick,
      low: Math.min(open, close) - wick * 0.85,
      close,
      ticks: 4,
    };
  });
}

export function applyQuoteClose(bars: OhlcBar[], price: number): OhlcBar[] {
  if (bars.length === 0 || !Number.isFinite(price) || price <= 0) return bars;
  const next = bars.map((bar) => ({ ...bar }));
  const last = next[next.length - 1];
  if (!last) return bars;
  last.close = price;
  last.high = Math.max(last.high, price);
  last.low = Math.min(last.low, price);
  return next;
}

/** Groups real ticks into OHLC bars. Empty seconds are left empty — nothing is interpolated. */
export function aggregateTicks(ticks: { price: number; ts: number }[], intervalMs: number): OhlcBar[] {
  if (intervalMs <= 0) return [];
  const sorted = ticks
    .filter((tick) => Number.isFinite(tick.price) && tick.price > 0 && Number.isFinite(tick.ts))
    .sort((a, b) => a.ts - b.ts);
  const buckets = new Map<number, OhlcBar>();
  for (const tick of sorted) {
    const time = Math.floor(Math.floor(tick.ts / intervalMs) * intervalMs / 1000);
    const bar = buckets.get(time);
    if (!bar) {
      buckets.set(time, {
        time,
        open: tick.price,
        high: tick.price,
        low: tick.price,
        close: tick.price,
        ticks: 1,
      });
      continue;
    }
    bar.high = Math.max(bar.high, tick.price);
    bar.low = Math.min(bar.low, tick.price);
    bar.close = tick.price;
    bar.ticks += 1;
  }
  return [...buckets.values()].sort((a, b) => a.time - b.time);
}
