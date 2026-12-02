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
