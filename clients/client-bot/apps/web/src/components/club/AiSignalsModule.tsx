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
const COVER_LABEL = ['Перше перекриття', 'Друге перекриття', 'Третє перекриття'];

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
  const raw = report.strength ?? 0;
  if (report.weak || raw < 50) return 55;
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
  const mid = levels.reduce((sum, value) => sum + value, 0) / levels.length;
  const span = Math.max(0.015, Math.max(...levels) - Math.min(...levels));
  const band = anchor >= 1000 ? anchor * 0.0035 : anchor >= 50 ? anchor * 0.0014 : anchor * 0.0011;
  const now = Math.floor(Date.now() / 1000);
  return report.bars.map((bar, index) => {
    const priceOf = (y: number) => anchor + ((1 - y) - mid) / span * band;
    const last = index === report.bars.length - 1;
    const move = priceOf(bar.close) - priceOf(bar.open);
    const open = last ? anchor - move : priceOf(bar.open);
    const close = last ? anchor : priceOf(bar.close);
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

function TimerRing({ seconds, total, sell }: { seconds: number; total: number; sell: boolean }) {
  const radius = 46;
  const circ = 2 * Math.PI * radius;
  const left = total > 0 ? Math.max(0, Math.min(1, seconds / total)) : 0;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const label = `${minutes}:${String(rest).padStart(2, '0')}`;
  const color = sell ? '#fb7185' : '#00E58A';
  return (
    <div className="relative mx-auto h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
        <motion.circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          animate={{ strokeDashoffset: circ * (1 - left) }}
          transition={{ duration: 0.35 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="font-display text-3xl text-[#F5F7F6]">{label}</p>
        <p className="text-[9px] tracking-[0.28em] text-[#84958F]">ТАЙМЕР</p>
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
    if (kind === 'win') {
      recordClubTrade({
        symbol: asset,
        direction: report.direction === 'BUY' ? 'CALL' : 'PUT',
        entryPrice: entry,
        timeframe,
        result: 'win',
        multiplier: cover === 0 ? 1 : cover === 1 ? 2 : cover === 2 ? 4 : 8,
      });
      setPhase('won');
      return;
    }
    setPhase('loss');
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
          <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="overflow-hidden rounded-[32px] border border-[#00E58A]/30 bg-[#06140F]">
            <div className="relative h-72">
              <img src={preview} alt="" className="h-full w-full object-cover opacity-60" />
              <motion.div className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-[#00E58A]/40 to-transparent" animate={{ top: ['-12%', '88%'] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} />
              <div className="absolute inset-0 bg-gradient-to-t from-[#020806] via-transparent to-[#020806]/40" />
            </div>
            <div className="-mt-14 relative px-5 pb-8 text-center">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#00E58A]">{scanTitle}</p>
              <p className="mt-2 font-serif text-2xl text-[#F5F7F6]">{STAGES[stage]}</p>
              <p className="mt-3 font-display text-5xl text-[#00E58A]">{progress}%</p>
              <div className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
                <motion.div className="h-full bg-[#00E58A]" animate={{ width: `${progress}%` }} />
              </div>
            </div>
          </motion.div>
        )}

        {screen === 'result' && report && analyzedAt && preview && (
          <motion.div key="result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            {report.status !== 'signal' || report.direction == null || entry == null ? (
              <div className="rounded-[24px] border border-amber-200/30 bg-[#06140F] p-5 text-center">
                <p className="font-serif text-2xl text-amber-100">Потрібне чіткіше фото</p>
                <p className="mt-2 text-sm leading-relaxed text-[#d7ebe3]">{report.summary}</p>
                <button type="button" onClick={() => setScreen('invite')} className="mt-4 w-full rounded-2xl border border-white/10 py-3 text-sm text-[#F5F7F6]">Інше фото</button>
              </div>
            ) : (
              <>
                <div className={`rounded-[24px] border px-4 py-3 ${sell ? 'border-rose-300/35 bg-rose-500/10' : 'border-[#00E58A]/35 bg-[#00E58A]/10'}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#84958F]">{cover > 0 ? `Перекриття ${cover}` : 'Угода'}</p>
                      <p className={`mt-1 font-serif text-3xl leading-none ${sell ? 'text-rose-100' : 'text-[#F5F7F6]'}`}>
                        <span className="mr-2">{sell ? '↓' : '↑'}</span>
                        {sell ? 'Вниз' : 'Вгору'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-xl text-[#F5F7F6]">{formatEntry(entry)}</p>
                      <p className={`mt-1 text-sm ${sell ? 'text-rose-200' : 'text-[#00E58A]'}`}>Сила {strength}%</p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-[#84958F]">{asset} · {tfLabel}</p>
                </div>

                {phase === 'live' && <TimerRing seconds={secondsLeft} total={totalSeconds} sell={sell} />}

                {phase === 'choice' && (
                  <div className="space-y-2 text-center">
                    <p className="text-[11px] uppercase tracking-[0.22em] text-[#84958F]">Час вийшов</p>
                    {cover < 3 && (
                      <button type="button" onClick={() => void startCover()} className="w-full rounded-[22px] border border-[#00E58A]/40 bg-[#00E58A]/10 py-3.5 text-sm font-semibold tracking-[0.12em] text-[#F5F7F6]">
                        {COVER_LABEL[cover]}
                      </button>
                    )}
                    <button type="button" onClick={() => mark('win')} className="w-full rounded-[22px] bg-[#00E58A] py-3.5 text-sm font-semibold tracking-[0.12em] text-[#04140e]">
                      Угода зійшла
                    </button>
                    {cover >= 3 && (
                      <button type="button" onClick={() => mark('loss')} className="w-full rounded-[22px] border border-rose-300/40 py-3.5 text-sm tracking-[0.08em] text-rose-100">
                        Зафіксувати мінус
                      </button>
                    )}
                  </div>
                )}

                {phase === 'won' && (
                  <div className="rounded-[24px] border border-[#00E58A]/30 bg-[#06140F] px-4 py-6 text-center">
                    <p className="font-serif text-3xl text-[#F5F7F6]">Угода зійшла</p>
                    <p className="mt-2 text-sm text-[#84958F]">{asset} · {formatEntry(entry)}</p>
                    <button type="button" onClick={() => { setScreen('invite'); setCover(0); }} className="mt-4 w-full rounded-2xl border border-white/10 py-3 text-sm text-[#F5F7F6]">Нове фото</button>
                  </div>
                )}

                {phase === 'loss' && (
                  <div className="rounded-[24px] border border-rose-300/30 bg-[#06140F] px-4 py-6 text-center">
                    <p className="font-serif text-3xl text-rose-100">Мінус зафіксовано</p>
                    <p className="mt-2 text-sm text-[#84958F]">Три перекриття не зайшли.</p>
                    <button type="button" onClick={() => { setScreen('invite'); setCover(0); }} className="mt-4 w-full rounded-2xl border border-white/10 py-3 text-sm text-[#F5F7F6]">Нове фото</button>
                  </div>
                )}

                {(phase === 'live' || phase === 'choice') && (
                  <>
                    <button type="button" onClick={() => setZoom(true)} className="relative block w-full overflow-hidden rounded-[24px] border border-white/10 bg-black">
                      <img src={preview} alt="Фото з позначкою" className="max-h-56 w-full object-contain" />
                      <PhotoMark report={report} />
                    </button>
                    {chartBars.length >= 6 && (
                      <div className="overflow-hidden rounded-[24px] border border-[#00E58A]/20 bg-[#06140F]">
                        <p className="px-3 pt-3 text-[10px] uppercase tracking-[0.16em] text-[#84958F]">Графік зі знімка · {formatEntry(entry)}</p>
                        <CandleChart bars={chartBars} resetKey={`${analyzedAt}:${entry}:${cover}`} className="h-48" />
                      </div>
                    )}
                  </>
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
