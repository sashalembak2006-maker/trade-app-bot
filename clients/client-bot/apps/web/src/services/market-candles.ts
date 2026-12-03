export interface CandleBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  ticks: number;
}

export interface CandleFeed {
  symbol: string;
  timeframe: string;
  connected: boolean;
  source: 'live-ticks' | 'none';
  candles: CandleBar[];
  tickCount: number;
  latest: number | null;
  thin: boolean;
  reason: string | null;
  updatedAt: number;
}

export async function fetchCandles(symbol: string, timeframe: string): Promise<CandleFeed> {
  const params = new URLSearchParams({ symbol, timeframe });
  const response = await fetch(`/api/market/candles?${params.toString()}`, { cache: 'no-store' });
  if (!response.ok) {
    return {
      symbol,
      timeframe,
      connected: false,
      source: 'none',
      candles: [],
      tickCount: 0,
      latest: null,
      thin: false,
      reason: 'Сервіс свічок зараз не відповідає.',
      updatedAt: Date.now(),
    };
  }
  return (await response.json()) as CandleFeed;
}
