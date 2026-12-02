import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { readBinarySignal, type BinaryFactor, type BinaryReading } from '@trade-app/shared';
import type { Asset } from '../../types';
import { wsClient } from '../../services/websocket';
import { fetchCandles, type CandleFeed } from '../../services/market-candles';
import { readChartHistory, saveChartAnalysis, type SavedMarketSignal } from '../../services/ai-signal-history';
import { CandleChart } from './CandleChart';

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
const MIN_BARS = 35;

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

function impactClass(impact: BinaryFactor['impact']): string {
  if (impact === 'positive') return 'text-[#00E58A]';
  if (impact === 'negative') return 'text-rose-300';
  return 'text-[#84958F]';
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

export function AiSignalsModule({ assets, onBack }: { assets: Asset[]; onBack: () => void }) {
  const otc = useMemo(() => assets.filter((asset) => asset.isOTC), [assets]);
  const [asset, setAsset] = useState('');
  const [timeframe, setTimeframe] = useState('1m');
  const [expiration, setExpiration] = useState('1m');
  const [feed, setFeed] = useState<CandleFeed | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [reading, setReading] = useState<BinaryReading | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [needMore, setNeedMore] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<SavedMarketSignal[]>(() => readChartHistory());
  const busy = useRef(false);
  const symbol = otc.some((item) => item.symbol === asset) ? asset : (otc[0]?.symbol ?? '');
  const tfLabel = TIMEFRAMES.find((item) => item.id === timeframe)?.label ?? timeframe;
  const expLabel = EXPIRATIONS.find((item) => item.id === expiration)?.label ?? expiration;
  const ready = (feed?.candles.length ?? 0) >= MIN_BARS;

  useEffect(() => {
    if (!symbol) return;
    let stop = false;
    const load = () => {
      fetchCandles(symbol, timeframe)
        .then((next) => { if (!stop) setFeed(next); })
        .catch(() => {
          if (!stop) {
            setFeed({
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
            });
          }
        });
    };
    load();
    const poll = window.setInterval(load, 2000);
    let debounce: number | null = null;
    const unsub = wsClient.subscribe([symbol], () => {
      if (debounce != null) return;
      debounce = window.setTimeout(() => {
        debounce = null;
        load();
      }, 1200);
    });
    return () => {
      stop = true;
      window.clearInterval(poll);
      if (debounce != null) window.clearTimeout(debounce);
      unsub();
    };
  }, [symbol, timeframe]);

  const run = async () => {
    if (!feed || feed.candles.length < MIN_BARS || busy.current) return;
    busy.current = true;
    setScanning(true);
    setReading(null);
    setNeedMore('');
    setProgress(4);
    setStage(0);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const visual = Math.min(92, Math.round(((Date.now() - started) / MIN_MS) * 92));
      setProgress(visual);
      setStage(Math.min(STAGES.length - 1, Math.floor((visual / 92) * (STAGES.length - 1))));
    }, 120);
    try {
      const next = readBinarySignal(feed.candles);
      await new Promise((resolve) => window.setTimeout(resolve, Math.max(0, MIN_MS - (Date.now() - started))));
      if (next.ok) {
        const at = new Date().toISOString();
        setAnalyzedAt(at);
        setReading(next);
        setHistory(saveChartAnalysis({
          asset: symbol,
          timeframe: tfLabel,
          expiration: expLabel,
          direction: next.direction,
          strength: next.strength,
          summary: next.summary,
          at,
        }));
      } else {
        setNeedMore(next.reason);
      }
      setProgress(100);
      setStage(STAGES.length - 1);
    } finally {
      window.clearInterval(timer);
      setScanning(false);
      busy.current = false;
    }
  };

  const status = !feed
    ? 'Перевірка потоку'
    : feed.connected && ready
      ? 'Потік OTC живий'
      : feed.connected
        ? `Збираємо свічки · ${feed.candles.length}/${MIN_BARS}`
        : 'Немає живого потоку OTC';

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
            <p className={`rounded-full border px-3 py-1 text-[11px] ${feed?.connected ? 'border-[#00E58A]/40 text-[#00E58A]' : 'border-white/15 text-[#84958F]'}`}>{status}</p>
          </div>

          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Усі OTC пари</span>
            <select value={symbol} onChange={(event) => { setAsset(event.target.value); setReading(null); setNeedMore(''); }} className="mt-2 w-full rounded-2xl border border-white/10 bg-[#06140F] px-3 py-3 text-sm text-[#F5F7F6] outline-none">
              {otc.length === 0 ? <option value="">Список пар ще не завантажено</option> : otc.map((item) => <option key={item.symbol} value={item.symbol}>{item.symbol}</option>)}
            </select>
          </label>

          <div className="relative overflow-hidden rounded-[24px] border border-[#00E58A]/25 bg-[#06140F]">
            <CandleChart bars={feed?.candles ?? []} resetKey={`${symbol}:${timeframe}`} />
            {(feed?.candles.length ?? 0) === 0 && (
              <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center px-6 text-center">
                <p className="max-w-xs rounded-2xl bg-black/55 px-4 py-3 text-sm leading-relaxed text-[#d7ebe3]">{feed?.reason ?? 'Очікуємо живі тіки OTC.'}</p>
              </div>
            )}
          </div>
          {feed?.thin && <p className="text-[12px] leading-relaxed text-[#84958F]">Багато свічок зібрані з одного тіку. Порожні інтервали не заповнюються.</p>}
          {feed?.reason && feed.candles.length > 0 && <p className="text-[12px] leading-relaxed text-[#84958F]">{feed.reason}</p>}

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

          <button type="button" disabled={!ready || scanning} onClick={() => void run()} className="w-full rounded-[22px] bg-[#00E58A] py-4 text-sm font-semibold tracking-[0.08em] text-[#04140e] disabled:bg-[#12352a] disabled:text-[#84958F]">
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

          {needMore && <p className="rounded-2xl border border-amber-200/30 px-4 py-3 text-sm text-amber-100">{needMore}</p>}

          {reading && (
            <div className="space-y-3">
              <div className={`rounded-[28px] border p-6 text-center ${reading.direction === 'SELL' ? 'border-rose-400/50 bg-rose-500/10 shadow-[0_0_36px_rgba(251,113,133,0.2)]' : 'border-[#00E58A]/50 bg-[#00E58A]/10 shadow-[0_0_36px_rgba(0,229,138,0.2)]'}`}>
                <p className={`text-4xl ${reading.direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>{reading.direction === 'SELL' ? '↓' : '↑'}</p>
                <p className="mt-1 font-serif text-4xl text-[#F5F7F6]">{reading.direction === 'SELL' ? 'ВНИЗ' : 'ВГОРУ'}</p>
                <p className={`mt-1 text-xs tracking-[0.2em] ${reading.direction === 'SELL' ? 'text-rose-200' : 'text-[#00E58A]'}`}>{reading.direction}</p>
                <p className="mt-2 text-sm text-[#d7ebe3]">{reading.summary}</p>
                <StrengthRing value={reading.strength} sell={reading.direction === 'SELL'} />
                <p className={`text-sm ${reading.direction === 'SELL' ? 'text-rose-200' : 'text-[#00E58A]'}`}>Оцінка сили сигналу — {reading.strength}%</p>
                {reading.weak && <p className="mt-2 text-[12px] text-amber-200">Підтвердження слабке: перевага невелика.</p>}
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
                  {reading.factors.map((factor) => (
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
