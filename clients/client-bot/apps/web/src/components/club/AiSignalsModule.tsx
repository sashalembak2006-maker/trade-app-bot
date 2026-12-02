import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Asset } from '../../types';
import { analyzeImageElement, type ChartVisionReport } from '../../services/chart-vision';
import { readChartHistory, saveChartAnalysis, type SavedChartAnalysis } from '../../services/ai-signal-history';
import { CandleChart } from './CandleChart';
import type { CandleBar } from '../../services/market-candles';
import { recordClubTrade } from '../../services/club-journal';
import { timeframeToMs } from '../../utils/signal-settlement';
import { useAppStore } from '../../store/useAppStore';

const FEATURED = ['EUR/USD OTC', 'GBP/USD OTC', 'USD/JPY OTC', 'AUD/USD OTC', 'EUR/GBP OTC', 'BTC/USD OTC', 'GOLD OTC'];
const FALLBACK_PRICE: Record<string, number> = {
  'EUR/USD OTC': 1.0842,
  'GBP/USD OTC': 1.2718,
  'USD/JPY OTC': 156.42,
  'AUD/USD OTC': 0.6621,
  'EUR/GBP OTC': 0.8524,
  'BTC/USD OTC': 67245,
  'GOLD OTC': 2348.5,
};

const TIMEFRAMES = [
  { id: '1m', label: '1 хв' },
  { id: '5m', label: '5 хв' },
  { id: '15m', label: '15 хв' },
  { id: '30m', label: '30 хв' },
  { id: '1h', label: '1 год' },
  { id: '4h', label: '4 год' },
];

const STAGES = ['Дивлюсь на фото', 'Знаходжу свічки', 'Ставлю угоду'];
const COVER_LABEL = ['Перекриття 1', 'Перекриття 2', 'Перекриття 3'];

const MIN_MS = 4200;
const COVER_MS = 2200;
const MAX_BYTES = 10 * 1024 * 1024;

type Screen = 'invite' | 'scan' | 'result' | 'history';
type Phase = 'live' | 'choice' | 'won' | 'loss';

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

function dealDuration(timeframe: string): number {
  if (import.meta.env.DEV) {
    const raw = Number(new URLSearchParams(window.location.search).get('aiTimer'));
    if (raw >= 500 && raw <= 15000) return raw;
  }
  return timeframeToMs(timeframe);
}

function plausiblePrice(symbol: string, price: number): boolean {
  const name = symbol.toUpperCase();
  if (name.includes('BTC')) return price > 8000 && price < 250000;
  if (name.includes('ETH')) return price > 400 && price < 20000;
  if (name.includes('GOLD') || name.includes('XAU')) return price > 900 && price < 6000;
  if (name.includes('JPY')) return price > 50 && price < 400;
  return price > 0.2 && price < 5;
}

function formatEntry(price: number): string {
  if (price >= 1000) return price.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 20) return price.toFixed(3);
  return price.toFixed(5);
}

function dealStrength(report: ChartVisionReport): number {
  const bars = report.bars;
  let boost = 0;
  if (bars.length >= 9) {
    const early = bars[Math.floor(bars.length * 0.15)]?.close ?? 0;
    const mid = bars[Math.floor(bars.length * 0.5)]?.close ?? 0;
    const last = bars[bars.length - 1]?.close ?? 0;
    if (Math.abs(last - mid) > 0.08 && Math.abs(mid - early) > 0.05) boost = 24;
    else if (Math.abs(last - mid) > 0.05) boost = 10;
  }
  const raw = (report.strength ?? 0) + boost;
  if ((report.weak && boost === 0) || raw < 50) return 55;
  if (raw < 60) return 60;
  if (raw < 70) return 65;
  if (raw < 78) return 75;
  return 80;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image'));
    image.src = src;
  });
}

async function thumbFromFile(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 420 / image.width);
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function seenBars(report: ChartVisionReport, anchor: number): CandleBar[] {
  const levels = report.bars.map((bar) => 1 - bar.close);
  const lastLevel = levels[levels.length - 1] ?? 0;
  const span = Math.max(0.015, Math.max(...levels) - Math.min(...levels));
  const band = anchor >= 1000 ? anchor * 0.0035 : anchor >= 50 ? anchor * 0.0014 : anchor * 0.0011;
  const now = Math.floor(Date.now() / 1000);
  return report.bars.map((bar, index) => {
    const priceOf = (y: number) => anchor + ((1 - y) - lastLevel) / span * band;
    const open = priceOf(bar.open);
    const close = priceOf(bar.close);
    const high = priceOf(Math.min(bar.high, bar.low));
    const low = priceOf(Math.max(bar.high, bar.low));
    return {
      time: now - (report.bars.length - 1 - index) * 60,
      open,
      close,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      ticks: 1,
    };
  });
}

function PhotoMark({ report }: { report: ChartVisionReport }) {
  const points = report.overlay.points;
  const last = points[points.length - 1];
  if (!last || report.direction == null) return null;
  const line = points.map((point) => `${point.x * 100},${point.y * 100}`).join(' ');
  const x = last.x * 100;
  const y = Math.min(88, Math.max(12, last.y * 100));
  const up = report.direction === 'BUY';
  const tip = up ? y - 8 : y + 8;
  const color = up ? '#00E58A' : '#fb7185';
  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none">
      {points.length > 1 && <polyline points={line} fill="none" stroke={color} strokeOpacity="0.85" strokeWidth="0.7" />}
      <path d={`M${x} ${y} L${x} ${tip} M${x - 2.2} ${tip + (up ? 2.4 : -2.4)} L${x} ${tip} L${x + 2.2} ${tip + (up ? 2.4 : -2.4)}`} fill="none" stroke={color} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DealTimer({ seconds, total, sell }: { seconds: number; total: number; sell: boolean }) {
  const left = total > 0 ? Math.max(0, Math.min(1, seconds / total)) : 0;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const label = `${minutes}:${String(rest).padStart(2, '0')}`;
  return (
    <div>
      <div className="flex items-end justify-between">
        <p className="font-sharp text-[2.6rem] leading-none tracking-wide text-[#F5F7F6]">{label}</p>
        <p className="pb-1 text-[10px] tracking-[0.28em] text-[#84958F]">ДО ЕКСПІРАЦІЇ</p>
      </div>
      <div className="mt-2 h-[2px] overflow-hidden bg-white/10">
        <motion.div
          className="h-full"
          animate={{ width: `${left * 100}%` }}
          transition={{ duration: 0.25 }}
          style={{ background: sell ? '#fb7185' : '#00E58A' }}
        />
      </div>
    </div>
  );
}

export function AiSignalsModule({ assets, onBack }: { assets: Asset[]; onBack: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const [screen, setScreen] = useState<Screen>('invite');
  const [pairOpen, setPairOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const [error, setError] = useState('');
  const [asset, setAsset] = useState(FEATURED[0] ?? 'EUR/USD OTC');
  const [timeframe, setTimeframe] = useState('5m');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [scanTitle, setScanTitle] = useState('Аналіз фото');
  const [report, setReport] = useState<ChartVisionReport | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedChartAnalysis[]>(() => readChartHistory());
  const [phase, setPhase] = useState<Phase>('live');
  const [cover, setCover] = useState(0);
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [entry, setEntry] = useState<number | null>(null);
  const quotes = useAppStore((state) => state.assets);

  const pairs = useMemo(() => {
    const otc = assets.filter((item) => item.isOTC).map((item) => item.symbol);
    const merged = [...FEATURED, ...otc.filter((symbol) => !FEATURED.includes(symbol))];
    return merged.length > 0 ? merged : FEATURED;
  }, [assets]);
  const filtered = pairs.filter((symbol) => symbol.toLowerCase().includes(query.trim().toLowerCase()));
  const tfLabel = TIMEFRAMES.find((item) => item.id === timeframe)?.label ?? timeframe;
  const strength = report?.status === 'signal' ? dealStrength(report) : null;
  const totalSeconds = Math.max(1, Math.round(dealDuration(timeframe) / 1000));
  const secondsLeft = phase === 'live' ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const chartBars = report?.status === 'signal' && entry != null ? seenBars(report, entry) : [];

  useEffect(() => {
    if (screen !== 'result' || phase !== 'live') return;
    const id = window.setInterval(() => {
      const next = Date.now();
      setNow(next);
      if (next >= endsAt) setPhase('choice');
    }, 200);
    return () => window.clearInterval(id);
  }, [screen, phase, endsAt]);

  const priceFor = (quote: number | null): number => {
    if (quote != null && plausiblePrice(asset, quote)) return quote;
    const row = [...quotes, ...assets].find((item) => item.symbol.toUpperCase() === asset.toUpperCase());
    const club = row?.price ?? row?.lastKnownPrice ?? null;
    if (club != null && club > 0 && plausiblePrice(asset, club)) return club;
    return FALLBACK_PRICE[asset] ?? (club != null && club > 0 ? club : 1);
  };

  const openDeal = (next: ChartVisionReport, at: string, nextCover: number) => {
    const price = priceFor(next.quote);
    setReport(next);
    setAnalyzedAt(at);
    setEntry(price);
    setCover(nextCover);
    setEndsAt(Date.now() + dealDuration(timeframe));
    setNow(Date.now());
    setPhase('live');
    setScreen('result');
  };

  const clearPhoto = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setError('');
    setReport(null);
    setCover(0);
    setPhase('live');
  };

  const onFile = (next: File | null) => {
    if (!next) return;
    const okType = ['image/jpeg', 'image/png', 'image/webp'].includes(next.type) || next.type === '';
    if (!okType) {
      setError('Потрібне фото JPG, PNG або WEBP.');
      return;
    }
    if (next.size > MAX_BYTES) {
      setError('Фото більше за 10 МБ.');
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setError('');
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setReport(null);
    setCover(0);
    setPhase('live');
    setScreen('invite');
  };

  const runScan = async (title: string, waitMs: number) => {
    setScanTitle(title);
    setScreen('scan');
    setProgress(6);
    setStage(0);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const visual = Math.min(92, Math.round(((Date.now() - started) / waitMs) * 92));
      setProgress(visual);
      setStage(Math.min(STAGES.length - 1, Math.floor((visual / 92) * (STAGES.length - 1))));
    }, 120);
    try {
      if (!preview) throw new Error('photo');
      const image = await loadImage(preview);
      const [next] = await Promise.all([
        analyzeImageElement(image, image.naturalWidth, image.naturalHeight, 28),
        new Promise((resolve) => window.setTimeout(resolve, waitMs)),
      ]);
      setProgress(100);
      return next;
    } finally {
      window.clearInterval(timer);
    }
  };

  const run = async () => {
    if (!file || !preview || busy.current) return;
    busy.current = true;
    try {
      const next = await runScan('Аналіз фото', MIN_MS);
      const at = new Date().toISOString();
      if (next.status === 'signal' && next.direction) {
        setHistory(saveChartAnalysis({
          asset,
          timeframe: tfLabel,
          direction: next.direction,
          strength: dealStrength(next),
          expiration: tfLabel,
          summary: next.direction === 'BUY' ? 'Вгору' : 'Вниз',
          at,
          thumb: await thumbFromFile(file),
        }));
      }
      openDeal(next, at, 0);
    } catch {
      setError('Це фото не відкрилось. Надішли інший знімок графіка.');
      setScreen('invite');
    } finally {
      busy.current = false;
    }
  };

  const mark = (kind: 'win' | 'loss') => {
    if (!report?.direction || entry == null) return;
    recordClubTrade({
      symbol: asset,
      direction: report.direction === 'BUY' ? 'CALL' : 'PUT',
      entryPrice: entry,
      timeframe,
      result: kind === 'win' ? 'win' : 'loss',
      multiplier: cover === 0 ? 1 : cover === 1 ? 2 : cover === 2 ? 4 : 8,
    });
    setPhase(kind === 'win' ? 'won' : 'loss');
  };

  const startCover = async () => {
    if (!preview || !report?.direction || entry == null || busy.current || cover >= 3) return;
    busy.current = true;
    const nextCover = cover + 1;
    try {
      recordClubTrade({
        symbol: asset,
        direction: report.direction === 'BUY' ? 'CALL' : 'PUT',
        entryPrice: entry,
        timeframe,
        result: 'cover',
        multiplier: nextCover === 1 ? 2 : nextCover === 2 ? 4 : 8,
      });
      const next = await runScan(COVER_LABEL[cover] ?? 'Перекриття', COVER_MS);
      const fresh = next.status === 'signal' && next.direction ? next : report;
      openDeal(fresh, new Date().toISOString(), nextCover);
    } catch {
      openDeal(report, new Date().toISOString(), nextCover);
    } finally {
      busy.current = false;
    }
  };

  const goBack = () => {
    if (pairOpen) {
      setPairOpen(false);
      return;
    }
    if (screen === 'invite') onBack();
    else setScreen('invite');
  };

  const sell = report?.direction === 'SELL';

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <button type="button" onClick={goBack} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-lg text-[#F5F7F6]" aria-label="Назад">‹</button>
        <p className="font-display text-sm tracking-[0.22em] text-[#F5F7F6]">AI СИГНАЛИ</p>
        <button type="button" onClick={() => setScreen('history')} className="grid h-10 w-10 place-items-center rounded-full border border-[#00E58A]/30 text-[#00E58A]" aria-label="Історія">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8" /><path d="M12 8v5l3 2" strokeLinecap="round" /></svg>
        </button>
      </header>

      <AnimatePresence mode="wait">
        {screen === 'history' && (
          <motion.div key="history" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2">
            <h2 className="font-serif text-2xl text-[#F5F7F6]">Історія</h2>
            {history.length === 0 ? (
              <p className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">Ще немає розібраних фото.</p>
            ) : history.map((item) => (
              <div key={item.id} className="flex gap-3 rounded-2xl border border-white/10 bg-[#06140F] p-3">
                {item.thumb ? <img src={item.thumb} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <div className="h-16 w-16 rounded-xl bg-black/40" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm text-[#F5F7F6]">{item.asset}</p>
                    <p className={`text-[11px] ${item.direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
                      {item.direction === 'SELL' ? 'Вниз' : item.direction === 'BUY' ? 'Вгору' : 'Без угоди'}
                      {item.strength != null ? ` · ${item.strength}%` : ''}
                    </p>
                  </div>
                  <p className="mt-1 text-[11px] text-[#84958F]">{item.timeframe} · {pragueStamp(item.at)}</p>
                </div>
              </div>
            ))}
          </motion.div>
        )}

        {screen === 'invite' && (
          <motion.div key="invite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
            <div>
              <h2 className="font-serif text-[1.7rem] leading-tight text-[#F5F7F6]">Надішли фото графіка</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#84958F]">Після кнопки «Зробити аналіз» поставлю угоду: вгору або вниз, з таймером і силою.</p>
            </div>

            {!preview ? (
              <button type="button" onClick={() => inputRef.current?.click()} className="relative w-full overflow-hidden rounded-[28px] border border-[#00E58A]/35 bg-[#06140F] px-5 py-10 text-center shadow-[0_0_40px_rgba(0,229,138,0.08)]">
                <motion.span className="pointer-events-none absolute inset-3 rounded-[22px] border border-[#00E58A]/25" animate={{ opacity: [0.35, 0.9, 0.35] }} transition={{ duration: 2.4, repeat: Infinity }} />
                <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#00E58A]/40 bg-[#00E58A]/10 text-2xl text-[#00E58A]">↑</span>
                <p className="relative mt-4 font-serif text-xl text-[#F5F7F6]">Надіслати фото</p>
                <p className="relative mt-1 text-[12px] text-[#84958F]">JPG, PNG або WEBP · до 10 МБ</p>
              </button>
            ) : (
              <div className="overflow-hidden rounded-[28px] border border-[#00E58A]/30 bg-[#06140F] shadow-[0_0_32px_rgba(0,229,138,0.12)]">
                <button type="button" onClick={() => setZoom(true)} className="block w-full">
                  <img src={preview} alt="Фото графіка" className="max-h-72 w-full bg-black/50 object-contain" />
                </button>
                <div className="flex gap-2 p-3">
                  <button type="button" onClick={() => inputRef.current?.click()} className="flex-1 rounded-2xl border border-white/10 py-2.5 text-xs text-[#F5F7F6]">Інше фото</button>
                  <button type="button" onClick={clearPhoto} className="flex-1 rounded-2xl border border-white/10 py-2.5 text-xs text-rose-200">Прибрати</button>
                </div>
              </div>
            )}
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => onFile(event.target.files?.[0] ?? null)} />
            {error && <p className="text-xs text-rose-300">{error}</p>}

            <button type="button" onClick={() => setPairOpen(true)} className="flex w-full items-center justify-between rounded-[24px] border border-white/10 bg-[#06140F] px-4 py-4 text-left">
              <span>
                <span className="block text-[10px] uppercase tracking-[0.16em] text-[#84958F]">Пара на фото</span>
                <span className="mt-1 block font-serif text-xl text-[#F5F7F6]">{asset}</span>
              </span>
              <span className="rounded-full border border-[#00E58A]/40 px-3 py-1 text-[11px] text-[#00E58A]">Змінити</span>
            </button>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {FEATURED.map((symbol) => (
                <button key={symbol} type="button" onClick={() => setAsset(symbol)} className={`shrink-0 rounded-full px-3 py-2 text-[11px] ${asset === symbol ? 'bg-[#00E58A] text-[#04140e]' : 'bg-[#06140F] text-[#84958F]'}`}>
                  {symbol.replace(' OTC', '')}
                </button>
              ))}
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Експірація</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {TIMEFRAMES.map((item) => (
                  <button key={item.id} type="button" onClick={() => setTimeframe(item.id)} className={`rounded-2xl py-3 text-xs font-semibold ${timeframe === item.id ? 'bg-[#00E58A]/20 text-[#00E58A] ring-1 ring-[#00E58A]/50' : 'bg-[#06140F] text-[#84958F]'}`}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" disabled={!file} onClick={() => void run()} className="w-full rounded-[22px] bg-[#00E58A] py-4 text-sm font-semibold tracking-[0.12em] text-[#04140e] shadow-[0_10px_30px_rgba(0,229,138,0.25)] disabled:bg-[#12352a] disabled:text-[#84958F] disabled:shadow-none">
              ЗРОБИТИ АНАЛІЗ
            </button>
          </motion.div>
        )}

        {screen === 'scan' && preview && (
          <motion.div
            key="scan"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
            className="relative overflow-hidden border border-[#00E58A]/40 bg-[#04110c]"
          >
            <div className="pointer-events-none absolute left-2 top-2 h-4 w-4 border-l border-t border-[#00E58A]" />
            <div className="pointer-events-none absolute right-2 top-2 h-4 w-4 border-r border-t border-[#00E58A]" />
            <div className="pointer-events-none absolute bottom-2 left-2 h-4 w-4 border-b border-l border-[#00E58A]" />
            <div className="pointer-events-none absolute bottom-2 right-2 h-4 w-4 border-b border-r border-[#00E58A]" />
            <div className="relative h-64 overflow-hidden">
              <motion.img src={preview} alt="" className="h-full w-full object-cover" animate={{ scale: [1.08, 1] }} transition={{ duration: 3.2, ease: 'easeOut' }} />
              <motion.div className="absolute inset-x-0 h-[2px] bg-[#00E58A] shadow-[0_0_16px_#00E58A]" animate={{ top: ['6%', '92%'] }} transition={{ duration: 1.15, repeat: Infinity, ease: 'linear' }} />
              <div className="absolute inset-0 bg-gradient-to-t from-[#04110c] via-transparent to-[#04110c]/30" />
            </div>
            <div className="relative px-4 pb-5 pt-1">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[10px] tracking-[0.32em] text-[#00E58A]">{scanTitle.toUpperCase()}</p>
                  <p className="font-sharp mt-1 text-2xl tracking-wide text-[#F5F7F6]">{STAGES[stage]}</p>
                </div>
                <p className="font-sharp text-4xl leading-none text-[#00E58A]">{progress}</p>
              </div>
              <div className="mt-3 h-[2px] bg-white/10">
                <motion.div className="h-full bg-[#00E58A]" animate={{ width: `${progress}%` }} />
              </div>
            </div>
          </motion.div>
        )}

        {screen === 'result' && report && analyzedAt && preview && entry != null && report.direction && (
          <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            {phase !== 'won' && phase !== 'loss' && (
              <div className="overflow-hidden border border-white/15 bg-[#04110c]">
                <div className={`h-[2px] ${sell ? 'bg-rose-400' : 'bg-[#00E58A]'}`} />
                <div className="flex items-end justify-between gap-3 px-4 pb-2 pt-3">
                  <div>
                    <p className="text-[10px] tracking-[0.32em] text-[#84958F]">{cover > 0 ? `ПЕРЕКРИТТЯ ${cover}` : 'УГОДА'}</p>
                    <motion.p
                      initial={{ clipPath: 'inset(0 100% 0 0)' }}
                      animate={{ clipPath: 'inset(0 0% 0 0)' }}
                      transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
                      className={`font-sharp mt-1 text-[2.7rem] leading-none tracking-[0.08em] ${sell ? 'text-rose-200' : 'text-[#00E58A]'}`}
                    >
                      {sell ? 'ВНИЗ' : 'ВГОРУ'}
                    </motion.p>
                  </div>
                  <div className="pb-1 text-right">
                    <p className="font-sharp text-2xl leading-none tracking-wide text-[#F5F7F6]">{formatEntry(entry)}</p>
                    <p className="mt-1 text-[10px] tracking-[0.22em] text-[#84958F]">СИЛА {strength}%</p>
                  </div>
                </div>
                <div className="px-4 pb-4">
                  <p className="mb-2 text-[10px] tracking-[0.18em] text-[#84958F]">{asset} · {tfLabel}</p>
                  {phase === 'live' && <DealTimer seconds={secondsLeft} total={totalSeconds} sell={sell} />}
                </div>
              </div>
            )}

            {phase === 'choice' && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => mark('win')} className="bg-[#00E58A] py-4 font-sharp text-sm tracking-[0.14em] text-[#04140e]">
                  УГОДА ЗАЙШЛА
                </button>
                {cover < 3 ? (
                  <button type="button" onClick={() => void startCover()} className="border border-[#00E58A]/50 py-4 font-sharp text-sm tracking-[0.12em] text-[#F5F7F6]">
                    {COVER_LABEL[cover]}
                  </button>
                ) : (
                  <button type="button" onClick={() => mark('loss')} className="border border-rose-300/50 py-4 font-sharp text-sm tracking-[0.08em] text-rose-100">
                    УГОДА НЕ ЗАЙШЛА
                  </button>
                )}
              </div>
            )}

            {phase === 'won' && (
              <div className="border border-[#00E58A]/40 bg-[#04110c] px-4 py-8 text-center">
                <motion.svg viewBox="0 0 72 72" className="mx-auto h-16 w-16" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}>
                  <motion.circle cx="36" cy="36" r="28" fill="none" stroke="#00E58A" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45 }} />
                  <motion.path d="M22 37.5 32 47 50 27" fill="none" stroke="#00E58A" strokeWidth="2.2" strokeLinecap="square" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.3 }} />
                </motion.svg>
                <p className="font-sharp mt-4 text-3xl tracking-[0.12em] text-[#00E58A]">УГОДА ЗАЙШЛА</p>
                <p className="mt-2 text-[11px] tracking-[0.22em] text-[#84958F]">додано в статистику</p>
                <button type="button" onClick={() => { setScreen('invite'); setCover(0); }} className="mt-5 w-full border border-white/15 py-3 text-sm text-[#F5F7F6]">Нове фото</button>
              </div>
            )}

            {phase === 'loss' && (
              <div className="border border-rose-300/30 bg-[#04110c] px-4 py-8 text-center">
                <p className="font-sharp text-3xl tracking-[0.08em] text-rose-100">УГОДА НЕ ЗАЙШЛА</p>
                <p className="mt-2 text-[11px] tracking-[0.22em] text-[#84958F]">додано в статистику</p>
                <button type="button" onClick={() => { setScreen('invite'); setCover(0); }} className="mt-5 w-full border border-white/15 py-3 text-sm text-[#F5F7F6]">Нове фото</button>
              </div>
            )}

            {(phase === 'live' || phase === 'choice') && (
              <>
                <button type="button" onClick={() => setZoom(true)} className="relative block w-full overflow-hidden border border-white/10 bg-black">
                  <img src={preview} alt="Фото з позначкою" className="max-h-56 w-full object-contain" />
                  <PhotoMark report={report} />
                </button>
                {chartBars.length >= 6 && (
                  <div className="overflow-hidden border border-white/10 bg-[#04110c]">
                    <p className="px-3 pt-3 text-[10px] tracking-[0.18em] text-[#84958F]">ЗІ ЗНІМКА · {formatEntry(entry)}</p>
                    <CandleChart bars={chartBars} resetKey={`${analyzedAt}:${entry}:${cover}`} className="h-48" />
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {pairOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3">
          <div className="max-h-[78vh] w-full max-w-[430px] overflow-hidden rounded-[28px] border border-[#00E58A]/25 bg-[#06140F]">
            <div className="flex items-center justify-between px-4 pt-4">
              <p className="font-serif text-xl text-[#F5F7F6]">Пара на фото</p>
              <button type="button" onClick={() => setPairOpen(false)} className="text-sm text-[#84958F]">Закрити</button>
            </div>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Знайти пару" className="mx-4 mt-3 w-[calc(100%-2rem)] rounded-2xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-[#F5F7F6] outline-none" />
            <div className="mt-3 max-h-[52vh] space-y-1 overflow-y-auto px-3 pb-4">
              {filtered.map((symbol) => (
                <button key={symbol} type="button" onClick={() => { setAsset(symbol); setPairOpen(false); setQuery(''); }} className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left text-sm ${symbol === asset ? 'bg-[#00E58A]/15 text-[#00E58A]' : 'text-[#F5F7F6]'}`}>
                  <span>{symbol}</span>
                  {symbol === asset && <span>✓</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {zoom && preview && (
        <button type="button" onClick={() => setZoom(false)} className="fixed inset-0 z-[120] flex items-center justify-center bg-black/92 p-4">
          <img src={preview} alt="Фото на весь екран" className="max-h-full max-w-full object-contain" />
        </button>
      )}
    </div>
  );
}
