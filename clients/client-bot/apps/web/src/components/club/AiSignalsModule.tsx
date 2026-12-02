import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { applyQuoteClose, quoteCandleWindow, scoreCandleSignal, type OhlcBar, type SignalResult } from '@trade-app/shared';
import type { Asset } from '../../types';
import { resolveEntryPrice } from '../../services/local-signal';
import { useAppStore } from '../../store/useAppStore';
import { readChartHistory, saveChartAnalysis, type SavedMarketSignal } from '../../services/ai-signal-history';
import { CandleChart } from './CandleChart';
import type { CandleBar } from '../../services/market-candles';

const TIMEFRAMES = [
  { id: '5s', label: '5 с' },
  { id: '15s', label: '15 с' },
  { id: '30s', label: '30 с' },
  { id: '1m', label: '1 хв' },
  { id: '3m', label: '3 хв' },
  { id: '5m', label: '5 хв' },
  { id: '15m', label: '15 хв' },
  { id: '30m', label: '30 хв' },
  { id: '1h', label: '1 год' },
];

const EXPIRATIONS = [
  { id: '5s', label: '5 с' },
  { id: '15s', label: '15 с' },
  { id: '30s', label: '30 с' },
  { id: '1m', label: '1 хв' },
  { id: '3m', label: '3 хв' },
  { id: '5m', label: '5 хв' },
];

const STAGES = [
  'Сканування графіка',
  'Аналіз свічок',
  'Аналіз тренду',
  'Перевірка індикаторів',
  'Визначення напрямку',
  'Формування сигналу',
];

const MIN_MS = 5000;
const INTERVAL_MS: Record<string, number> = {
  '5s': 5000,
  '15s': 15000,
  '30s': 30000,
  '1m': 60000,
  '3m': 180000,
  '5m': 300000,
  '15m': 900000,
  '30m': 1800000,
  '1h': 3600000,
};

function pragueStamp(iso: string): string {
  return new Date(iso).toLocaleString('uk-UA', {
    timeZone: 'Europe/Prague',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function impactClass(impact: 'positive' | 'negative' | 'neutral'): string {
  if (impact === 'positive') return 'text-[#00E58A]';
  if (impact === 'negative') return 'text-rose-300';
  return 'text-[#84958F]';
}

function priceText(price: number): string {
  const digits = price >= 1000 ? 2 : price >= 50 ? 3 : price >= 5 ? 4 : 5;
  return price.toFixed(digits);
}

function toBars(bars: OhlcBar[]): CandleBar[] {
  return bars.map((bar) => ({ time: bar.time, open: bar.open, high: bar.high, low: bar.low, close: bar.close, ticks: bar.ticks }));
}

function StrengthRing({ value, sell }: { value: number; sell: boolean }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const dash = (value / 100) * c;
  return (
    <svg viewBox="0 0 72 72" className="mx-auto h-16 w-16">
      <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
      <circle cx="36" cy="36" r={r} fill="none" stroke={sell ? '#fb7185' : '#00E58A'} strokeWidth="4" strokeDasharray={`${dash} ${c - dash}`} strokeLinecap="round" transform="rotate(-90 36 36)" />
    </svg>
  );
}

function explainSignal(result: SignalResult, direction: 'BUY' | 'SELL'): { title: string; result: string; detail: string; impact: 'positive' | 'negative' | 'neutral' }[] {
  const ind = result.indicators;
  const side = direction === 'BUY' ? 'ВГОРУ' : 'ВНИЗ';
  const trendLean = ind.trend === 'up' ? 'BUY' : ind.trend === 'down' ? 'SELL' : null;
  const rsiLean = ind.rsi < 35 ? 'BUY' : ind.rsi > 65 ? 'SELL' : null;
  const macdLean = ind.macd > ind.macdSignal ? 'BUY' : ind.macd < ind.macdSignal ? 'SELL' : null;
  const emaLean = ind.ema21 > ind.ema50 ? 'BUY' : ind.ema21 < ind.ema50 ? 'SELL' : null;
  const bandLean = result.entryPrice < ind.bollingerLower ? 'BUY' : result.entryPrice > ind.bollingerUpper ? 'SELL' : null;
  const mark = (lean: 'BUY' | 'SELL' | null) => (lean == null ? 'neutral' : lean === direction ? 'positive' : 'negative');
  return [
    { title: 'Структура ринку', result: ind.trend === 'up' ? 'Висхідна' : ind.trend === 'down' ? 'Низхідна' : 'Бокова', detail: ind.trend === 'up' ? 'Котирування клубу тримає висхідний нахил. Це підтримує ВГОРУ.' : ind.trend === 'down' ? 'Котирування клубу тримає низхідний нахил. Це підтримує ВНИЗ.' : 'Нахил майже боковий, структура не перетягує напрям сама.', impact: mark(trendLean) },
    { title: 'Поточний тренд', result: side, detail: `Угода як у сигналах залу: ціна ${priceText(result.entryPrice)} дає перевагу ${side}.`, impact: 'positive' },
    { title: 'Свічкові формації', result: direction === 'BUY' ? 'Перевага покупок' : 'Перевага продажів', detail: 'Останні свічки вікна пораховані тим самим рушієм, що й сигнал пари.', impact: 'positive' },
    { title: 'Аналіз тіней', result: `Волатильність ${ind.volatility}`, detail: 'Розмах свічок входить у силу сигналу разом із трендом і осциляторами.', impact: 'neutral' },
    { title: 'EMA', result: `21 ${priceText(ind.ema21)} · 50 ${priceText(ind.ema50)}`, detail: emaLean === 'BUY' ? 'EMA 21 вище EMA 50. Середні підтримують ВГОРУ.' : emaLean === 'SELL' ? 'EMA 21 нижче EMA 50. Середні підтримують ВНИЗ.' : 'Середні майже разом.', impact: mark(emaLean) },
    { title: 'RSI', result: String(ind.rsi), detail: rsiLean === 'BUY' ? `RSI ${ind.rsi} у зоні відскоку вгору.` : rsiLean === 'SELL' ? `RSI ${ind.rsi} у зоні відскоку вниз.` : `RSI ${ind.rsi} без крайньої зони.`, impact: mark(rsiLean) },
    { title: 'MACD', result: macdLean === 'BUY' ? 'Вгору' : macdLean === 'SELL' ? 'Вниз' : 'Разом', detail: macdLean === 'BUY' ? 'MACD вище сигнальної лінії. Імпульс підтримує ВГОРУ.' : macdLean === 'SELL' ? 'MACD нижче сигнальної лінії. Імпульс підтримує ВНИЗ.' : 'MACD і сигнальна лінія поруч.', impact: mark(macdLean) },
    { title: 'Підтримка та опір', result: `${priceText(ind.bollingerLower)} / ${priceText(ind.bollingerUpper)}`, detail: bandLean === 'BUY' ? 'Ціна біля нижньої межі смуги. Це підтримує ВГОРУ.' : bandLean === 'SELL' ? 'Ціна біля верхньої межі смуги. Це підтримує ВНИЗ.' : 'Ціна всередині смуги Боллінджера.', impact: mark(bandLean) },
    { title: 'Імпульс покупців і продавців', result: `${result.callScore} / ${result.putScore}`, detail: direction === 'BUY' ? 'Балів за ВГОРУ більше, ніж за ВНИЗ.' : 'Балів за ВНИЗ більше, ніж за ВГОРУ.', impact: 'positive' },
    { title: 'Основна причина напрямку', result: side, detail: `Напрям ${side} поставлено тим самим розрахунком, що й сигнал пари. Оцінка сили ${result.confidence} — це перевага факторів, не ймовірність прибутку.`, impact: 'positive' },
  ];
}

export function AiSignalsModule({ assets, onBack }: { assets: Asset[]; onBack: () => void }) {
  const otc = useMemo(() => assets.filter((item) => item.isOTC), [assets]);
  const [asset, setAsset] = useState('');
  const [timeframe, setTimeframe] = useState('1m');
  const [expiration, setExpiration] = useState('1m');
  const [bars, setBars] = useState<CandleBar[]>([]);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [reading, setReading] = useState<ReturnType<typeof explainSignal> | null>(null);
  const [direction, setDirection] = useState<'BUY' | 'SELL' | null>(null);
  const [strength, setStrength] = useState<number | null>(null);
  const [summary, setSummary] = useState('');
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<SavedMarketSignal[]>(() => readChartHistory());
  const busy = useRef(false);
  const windowRef = useRef<OhlcBar[]>([]);
  const builtFor = useRef('');
  const anchorRef = useRef<number | null>(null);
  const spanRef = useRef(0);
  const symbol = otc.some((item) => item.symbol === asset) ? asset : (otc[0]?.symbol ?? '');
  const selected = otc.find((item) => item.symbol === symbol) ?? null;
  const quote = useAppStore((state) => {
    const row = state.assets.find((item) => item.symbol === symbol);
    const price = row?.price ?? row?.lastKnownPrice ?? null;
    return price != null && price > 0 ? price : null;
  });
  const tfLabel = TIMEFRAMES.find((item) => item.id === timeframe)?.label ?? timeframe;
  const expLabel = EXPIRATIONS.find((item) => item.id === expiration)?.label ?? expiration;
  const price = quote ?? (selected ? resolveEntryPrice(symbol, selected) : null);

  useEffect(() => {
    if (!symbol || price == null) return;
    const key = `${symbol}:${timeframe}`;
    const band = Math.max(spanRef.current * 0.25, Math.abs(price) * 0.0008);
    const drifted = anchorRef.current != null && Math.abs(price - anchorRef.current) > band;
    if (builtFor.current !== key || drifted || windowRef.current.length === 0) {
      const next = quoteCandleWindow(symbol, price, INTERVAL_MS[timeframe] ?? 60_000);
      const high = Math.max(...next.map((bar) => bar.high));
      const low = Math.min(...next.map((bar) => bar.low));
      windowRef.current = next;
      builtFor.current = key;
      anchorRef.current = price;
      spanRef.current = high - low;
    } else {
      windowRef.current = applyQuoteClose(windowRef.current, price);
    }
    setBars(toBars(windowRef.current));
  }, [symbol, timeframe, price]);

  const run = async () => {
    if (price == null || !selected || busy.current) return;
    busy.current = true;
    setScanning(true);
    setProgress(4);
    setStage(0);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const visual = Math.min(92, Math.round(((Date.now() - started) / MIN_MS) * 92));
      setProgress(visual);
      setStage(Math.min(STAGES.length - 1, Math.floor((visual / 92) * (STAGES.length - 1))));
    }, 120);
    try {
      const windowBars = applyQuoteClose(
        windowRef.current.length > 0 ? windowRef.current : quoteCandleWindow(symbol, price, INTERVAL_MS[timeframe] ?? 60_000),
        price,
      );
      windowRef.current = windowBars;
      const scored = scoreCandleSignal({
        assetId: selected.id,
        symbol,
        timeframe,
        price,
        payout: selected.payout,
        isOTC: true,
      }, windowBars.map((bar) => ({
        time: bar.time * 1000,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        volume: 1000,
      })));
      await new Promise((resolve) => window.setTimeout(resolve, Math.max(0, MIN_MS - (Date.now() - started))));
      const side = scored.direction === 'CALL' ? 'BUY' : 'SELL';
      const at = new Date().toISOString();
      setDirection(side);
      setStrength(scored.confidence);
      setSummary(side === 'BUY' ? 'Сигнал вгору, як у залі угод.' : 'Сигнал вниз, як у залі угод.');
      setReading(explainSignal(scored, side));
      setAnalyzedAt(at);
      setBars(toBars(windowBars));
      setHistory(saveChartAnalysis({
        asset: symbol,
        timeframe: tfLabel,
        expiration: expLabel,
        direction: side,
        strength: scored.confidence,
        summary: side === 'BUY' ? 'Вгору' : 'Вниз',
        at,
      }));
      setProgress(100);
      setStage(STAGES.length - 1);
    } finally {
      window.clearInterval(timer);
      setScanning(false);
      busy.current = false;
    }
  };

  const status = price == null ? 'Ціна пари оновлюється' : priceText(price);

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <button type="button" onClick={() => (historyOpen ? setHistoryOpen(false) : onBack())} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-[#F5F7F6]" aria-label="Назад">‹</button>
        <p className="font-display text-sm tracking-[0.18em] text-[#F5F7F6]">AI СИГНАЛИ</p>
        <button type="button" onClick={() => setHistoryOpen(true)} className="grid h-9 w-9 place-items-center rounded-full border border-[#00E58A]/30 text-[#00E58A]" aria-label="Історія">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8" /><path d="M12 8v5l3 2" strokeLinecap="round" /></svg>
        </button>
      </header>

      {historyOpen ? (
        <div className="space-y-2">
          <h2 className="font-serif text-xl text-[#F5F7F6]">Історія сигналів</h2>
          {history.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">Збережених сигналів ще немає.</p>
          ) : history.map((item) => (
            <div key={item.id} className="rounded-2xl border border-white/10 bg-[#06140F] px-4 py-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-[#F5F7F6]">{item.asset}</p>
                <p className={`text-[11px] ${item.direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
                  {item.direction === 'BUY' ? 'Вгору' : 'Вниз'} · {item.strength}%
                </p>
              </div>
              <p className="mt-1 text-[11px] text-[#84958F]">{item.timeframe} · експірація {item.expiration} · {pragueStamp(item.at)}</p>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Актив</p>
              <p className="mt-1 text-lg text-[#F5F7F6]">{symbol || 'Немає OTC пар'}</p>
            </div>
            <p className="rounded-full border border-[#00E58A]/40 px-3 py-1 text-[11px] text-[#00E58A]">{status}</p>
          </div>

          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Усі OTC пари</span>
            <select value={symbol} onChange={(event) => { setAsset(event.target.value); setReading(null); setDirection(null); }} className="mt-2 w-full rounded-2xl border border-white/10 bg-[#06140F] px-3 py-3 text-sm text-[#F5F7F6] outline-none">
              {otc.length === 0 ? <option value="">Список пар ще не завантажено</option> : otc.map((item) => <option key={item.symbol} value={item.symbol}>{item.symbol}</option>)}
            </select>
          </label>

          <div className="relative overflow-hidden rounded-[24px] border border-[#00E58A]/25 bg-[#06140F]">
            <CandleChart bars={bars} resetKey={`${symbol}:${timeframe}`} />
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Таймфрейм графіка</p>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {TIMEFRAMES.map((item) => (
                <button key={item.id} type="button" onClick={() => { setTimeframe(item.id); setReading(null); }} className={`shrink-0 rounded-2xl px-3 py-3 text-xs font-semibold ${timeframe === item.id ? 'bg-[#00E58A]/20 text-[#00E58A] ring-1 ring-[#00E58A]/50' : 'bg-[#06140F] text-[#84958F]'}`}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Експірація угоди</p>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {EXPIRATIONS.map((item) => (
                <button key={item.id} type="button" onClick={() => setExpiration(item.id)} className={`shrink-0 rounded-2xl px-3 py-3 text-xs font-semibold ${expiration === item.id ? 'bg-[#00E58A]/20 text-[#00E58A] ring-1 ring-[#00E58A]/50' : 'bg-[#06140F] text-[#84958F]'}`}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <button type="button" disabled={price == null || scanning} onClick={() => void run()} className="w-full rounded-[22px] bg-[#00E58A] py-4 text-sm font-semibold tracking-[0.08em] text-[#04140e] disabled:bg-[#12352a] disabled:text-[#84958F]">
            ПРОАНАЛІЗУВАТИ РИНОК
          </button>

          {scanning && (
            <div className="rounded-[28px] border border-[#00E58A]/25 bg-[#06140F] px-4 py-8 text-center">
              <div className="relative mx-auto h-36 w-36">
                {[0, 1, 2].map((ring) => (
                  <motion.span key={ring} className="absolute inset-0 rounded-full border border-[#00E58A]/30" animate={{ rotate: 360 }} transition={{ duration: 3 + ring, repeat: Infinity, ease: 'linear' }} />
                ))}
                <div className="absolute inset-8 grid place-items-center rounded-full bg-[#00E58A]/10 text-xs tracking-[0.2em] text-[#00E58A]">AI</div>
              </div>
              <p className="mt-4 font-serif text-xl text-[#F5F7F6]">{STAGES[stage]}</p>
              <p className="mt-2 text-3xl text-[#00E58A]">{progress}%</p>
            </div>
          )}

          {direction && reading && strength != null && (
            <div className="space-y-3">
              <div className={`rounded-[28px] border p-6 text-center ${direction === 'SELL' ? 'border-rose-400/50 bg-rose-500/10 shadow-[0_0_36px_rgba(251,113,133,0.2)]' : 'border-[#00E58A]/50 bg-[#00E58A]/10 shadow-[0_0_36px_rgba(0,229,138,0.2)]'}`}>
                <p className={`text-4xl ${direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>{direction === 'SELL' ? '↓' : '↑'}</p>
                <p className="mt-1 font-serif text-4xl text-[#F5F7F6]">{direction === 'SELL' ? 'ВНИЗ' : 'ВГОРУ'}</p>
                <p className={`mt-1 text-xs tracking-[0.2em] ${direction === 'SELL' ? 'text-rose-200' : 'text-[#00E58A]'}`}>{direction}</p>
                <p className="mt-2 text-sm text-[#d7ebe3]">{summary}</p>
                <StrengthRing value={strength} sell={direction === 'SELL'} />
                <p className={`text-sm ${direction === 'SELL' ? 'text-rose-200' : 'text-[#00E58A]'}`}>Оцінка сили сигналу — {strength}%</p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Актив</p><p className="mt-1 text-[#F5F7F6]">{symbol}</p></div>
                <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Таймфрейм</p><p className="mt-1 text-[#F5F7F6]">{tfLabel}</p></div>
                <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Експірація</p><p className="mt-1 text-[#F5F7F6]">{expLabel}</p></div>
                <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Час сигналу</p><p className="mt-1 text-[#F5F7F6]">{analyzedAt ? pragueStamp(analyzedAt) : '—'}</p></div>
              </div>
              <div className="rounded-[24px] border border-white/10 bg-[#06140F] p-4">
                <p className="text-sm font-semibold text-[#F5F7F6]">Детальний аналіз AI</p>
                <div className="mt-3 space-y-3">
                  {reading.map((factor) => (
                    <div key={factor.title}>
                      <p className={`text-[11px] uppercase tracking-[0.14em] ${impactClass(factor.impact)}`}>{factor.title}</p>
                      <p className="mt-1 text-sm text-[#F5F7F6]">{factor.result}</p>
                      <p className="mt-1 text-[12px] leading-relaxed text-[#84958F]">{factor.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
