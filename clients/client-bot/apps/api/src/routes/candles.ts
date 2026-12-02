import { Router } from 'express';
import { CANDLE_INTERVALS, aggregateTicks, resolveTickAssetQuery } from '@trade-app/shared';
import { getTickStore } from '../services/market-ticks.js';

const router = Router();

const MIN_BARS = 35;

/** OHLC from live Pocket Option ticks only. Catalog and synthetic prices are not candles. */
router.get('/market/candles', (req, res) => {
  const symbol = resolveTickAssetQuery(String(req.query.symbol ?? req.query.asset ?? ''));
  const timeframe = String(req.query.timeframe ?? '1m');
  const interval = CANDLE_INTERVALS[timeframe];
  if (!symbol || !interval) {
    return res.status(400).json({ error: 'Невірний актив або таймфрейм' });
  }

  const ticks = getTickStore().liveHistory(symbol);
  const candles = aggregateTicks(ticks, interval).map(({ time, open, high, low, close, ticks: count }) => ({
    time,
    open,
    high,
    low,
    close,
    ticks: count,
  }));
  const last = ticks[ticks.length - 1];
  const connected = last != null && Date.now() - last.ts < 20_000;
  const thin = candles.length > 0 && candles.filter((bar) => bar.ticks < 2).length / candles.length > 0.6;
  let reason: string | null = null;
  if (ticks.length === 0) {
    reason = 'Немає живих тіків OTC. Синтетичні ціни з ринку на цей графік не ставляться.';
  } else if (!connected) {
    reason = 'Живий потік перервався. Нові свічки не домальовуються.';
  } else if (candles.length < MIN_BARS) {
    reason = `Зібрано ${candles.length} свічок. Для аналізу потрібно щонайменше ${MIN_BARS}.`;
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    symbol,
    timeframe,
    connected,
    source: ticks.length > 0 ? 'live-ticks' : 'none',
    candles,
    tickCount: ticks.length,
    latest: last?.price ?? null,
    thin,
    reason,
    updatedAt: Date.now(),
  });
});

export default router;
