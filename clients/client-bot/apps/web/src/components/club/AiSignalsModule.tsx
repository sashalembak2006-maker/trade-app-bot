import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Asset } from '../../types';
import { analyzeImageElement, recommendExpiration, type ChartFactor, type ChartVisionReport } from '../../services/chart-vision';
import { readChartHistory, saveChartAnalysis, type SavedChartAnalysis } from '../../services/ai-signal-history';
import { CandleChart } from './CandleChart';
import type { CandleBar } from '../../services/market-candles';

const FEATURED = ['EUR/USD OTC', 'GBP/USD OTC', 'USD/JPY OTC', 'AUD/USD OTC', 'EUR/GBP OTC', 'BTC/USD OTC', 'GOLD OTC'];

const TIMEFRAMES = [
  { id: '1m', label: '1 хв' },
  { id: '5m', label: '5 хв' },
  { id: '15m', label: '15 хв' },
  { id: '30m', label: '30 хв' },
  { id: '1h', label: '1 год' },
  { id: '4h', label: '4 год' },
];

const DEPTHS = [
  { id: 'short', label: 'Коротко', hint: 'Остання свічка' },
  { id: 'mid', label: 'Середньо', hint: 'Кілька свічок' },
  { id: 'full', label: 'Детально', hint: 'Уся структура' },
] as const;

const STAGES = [
  'Дивлюсь на фото',
  'Знаходжу свічки',
  'Читаю тіні',
  'Звіряю структуру',
  'Обираю напрям',
  'Готую угоду',
];

const MIN_MS = 5000;
const MAX_BYTES = 10 * 1024 * 1024;

type Depth = (typeof DEPTHS)[number]['id'];
type Screen = 'invite' | 'scan' | 'result' | 'history';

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

function impactClass(impact: ChartFactor['impact']): string {
  if (impact === 'positive') return 'text-[#00E58A]';
  if (impact === 'negative') return 'text-rose-300';
  return 'text-[#84958F]';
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

function seenBars(report: ChartVisionReport): CandleBar[] {
  const now = Math.floor(Date.now() / 1000);
  return report.bars.map((bar, index) => {
    const open = (1 - bar.open) * 10000;
    const close = (1 - bar.close) * 10000;
    const high = (1 - Math.min(bar.high, bar.low)) * 10000;
    const low = (1 - Math.max(bar.high, bar.low)) * 10000;
    return {
      time: now - (report.bars.length - 1 - index) * 60,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      ticks: 1,
    };
  });
}

function StrengthRing({ value, sell }: { value: number; sell: boolean }) {
  const radius = 34;
  const circ = 2 * Math.PI * radius;
  const dash = (value / 100) * circ;
  const color = sell ? '#fb7185' : '#00E58A';
  return (
    <svg viewBox="0 0 88 88" className="mx-auto h-24 w-24">
      <circle cx="44" cy="44" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
      <motion.circle
        cx="44"
        cy="44"
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circ - dash}`}
        transform="rotate(-90 44 44)"
        initial={{ strokeDashoffset: circ }}
        animate={{ strokeDashoffset: 0 }}
        transition={{ duration: 1.1, ease: 'easeOut' }}
      />
      <text x="44" y="48" textAnchor="middle" fill={color} fontSize="16">{value}</text>
    </svg>
  );
}

function ChartOverlay({ report }: { report: ChartVisionReport }) {
  const line = report.overlay.points.map((point) => `${point.x * 100},${point.y * 100}`).join(' ');
  const up = report.direction === 'BUY';
  const x = report.overlay.arrowX * 100;
  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none">
      <line x1="0" x2="100" y1={report.overlay.upper * 100} y2={report.overlay.upper * 100} stroke="#00E58A" strokeOpacity="0.55" strokeDasharray="2 2" />
      <line x1="0" x2="100" y1={report.overlay.lower * 100} y2={report.overlay.lower * 100} stroke="#fb7185" strokeOpacity="0.55" strokeDasharray="2 2" />
      {report.overlay.points.length > 1 && <polyline points={line} fill="none" stroke="#d1fae5" strokeWidth="1.1" />}
      {up && <path d={`M${x} 70 V22 M${x - 7} 34 L${x} 22 L${x + 7} 34`} fill="none" stroke="#00E58A" strokeWidth="1.8" />}
      {!up && report.direction === 'SELL' && <path d={`M${x} 26 V74 M${x - 7} 62 L${x} 74 L${x + 7} 62`} fill="none" stroke="#fb7185" strokeWidth="1.8" />}
    </svg>
  );
}

function FactorBlock({ title, items }: { title: string; items: ChartFactor[] }) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-[24px] border border-white/10 bg-[#06140F]/90 p-4">
      <p className="text-sm font-semibold text-[#F5F7F6]">{title}</p>
      <div className="mt-3 space-y-3">
        {items.map((factor) => (
          <div key={factor.title}>
            <p className={`text-[11px] uppercase tracking-[0.14em] ${impactClass(factor.impact)}`}>{factor.title}</p>
            <p className="mt-1 text-sm text-[#F5F7F6]">{factor.result}</p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#84958F]">{factor.detail}</p>
          </div>
        ))}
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
  const [depth, setDepth] = useState<Depth>('full');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [report, setReport] = useState<ChartVisionReport | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedChartAnalysis[]>(() => readChartHistory());

  const pairs = useMemo(() => {
    const otc = assets.filter((item) => item.isOTC).map((item) => item.symbol);
    const merged = [...FEATURED, ...otc.filter((symbol) => !FEATURED.includes(symbol))];
    return merged.length > 0 ? merged : FEATURED;
  }, [assets]);
  const filtered = pairs.filter((symbol) => symbol.toLowerCase().includes(query.trim().toLowerCase()));
  const tfLabel = TIMEFRAMES.find((item) => item.id === timeframe)?.label ?? timeframe;
  const expiry = report?.status === 'signal' ? recommendExpiration(timeframe, depth, report.volatility === 'elevated') : null;
  const chartBars = report?.status === 'signal' ? seenBars(report) : [];

  const clearPhoto = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setError('');
    setReport(null);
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
    setScreen('invite');
  };

  const run = async () => {
    if (!file || !preview || busy.current) return;
    busy.current = true;
    setScreen('scan');
    setProgress(4);
    setStage(0);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const visual = Math.min(92, Math.round(((Date.now() - started) / MIN_MS) * 92));
      setProgress(visual);
      setStage(Math.min(STAGES.length - 1, Math.floor((visual / 92) * (STAGES.length - 1))));
    }, 120);
    try {
      const image = await loadImage(preview);
      const focus = depth === 'short' ? 8 : depth === 'mid' ? 14 : 48;
      const [next] = await Promise.all([
        analyzeImageElement(image, image.naturalWidth, image.naturalHeight, focus),
        new Promise((resolve) => window.setTimeout(resolve, MIN_MS)),
      ]);
      const at = new Date().toISOString();
      const nextExpiry = next.status === 'signal' ? recommendExpiration(timeframe, depth, next.volatility === 'elevated') : null;
      setReport(next);
      setAnalyzedAt(at);
      setProgress(100);
      setStage(STAGES.length - 1);
      const thumb = await thumbFromFile(file);
      setHistory(saveChartAnalysis({
        asset,
        timeframe: tfLabel,
        direction: next.direction,
        strength: next.strength,
        expiration: nextExpiry?.label ?? '',
        summary: next.summary,
        at,
        thumb,
      }));
      setScreen('result');
    } catch {
      setError('Це фото не відкрилось. Надішли інший знімок графіка.');
      setScreen('invite');
    } finally {
      window.clearInterval(timer);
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
                  <p className="mt-1 text-[11px] text-[#84958F]">{item.timeframe}{item.expiration ? ` · експірація ${item.expiration}` : ''} · {pragueStamp(item.at)}</p>
                </div>
              </div>
            ))}
          </motion.div>
        )}

        {screen === 'invite' && (
          <motion.div key="invite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="space-y-4">
            <div>
              <h2 className="font-serif text-[1.7rem] leading-tight text-[#F5F7F6]">Надішли фото графіка</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#84958F]">Я перегляну знімок, розберу свічки і поставлю угоду: вгору або вниз. Далі покажу графік, який зчитав.</p>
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
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Таймфрейм на фото</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {TIMEFRAMES.map((item) => (
                  <button key={item.id} type="button" onClick={() => setTimeframe(item.id)} className={`rounded-2xl py-3 text-xs font-semibold ${timeframe === item.id ? 'bg-[#00E58A]/20 text-[#00E58A] ring-1 ring-[#00E58A]/50' : 'bg-[#06140F] text-[#84958F]'}`}>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Глибина розбору</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {DEPTHS.map((item) => (
                  <button key={item.id} type="button" onClick={() => setDepth(item.id)} className={`rounded-2xl px-2 py-3 text-center ${depth === item.id ? 'bg-[#00E58A]/15 ring-1 ring-[#00E58A]/45' : 'bg-[#06140F]'}`}>
                    <span className="block text-xs font-semibold text-[#F5F7F6]">{item.label}</span>
                    <span className="mt-1 block text-[10px] text-[#84958F]">{item.hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <button type="button" disabled={!file} onClick={() => void run()} className="w-full rounded-[22px] bg-[#00E58A] py-4 text-sm font-semibold tracking-[0.12em] text-[#04140e] shadow-[0_10px_30px_rgba(0,229,138,0.25)] disabled:bg-[#12352a] disabled:text-[#84958F] disabled:shadow-none">
              РОЗІБРАТИ ФОТО
            </button>
          </motion.div>
        )}

        {screen === 'scan' && preview && (
          <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="overflow-hidden rounded-[32px] border border-[#00E58A]/30 bg-[#06140F]">
            <div className="relative h-80">
              <img src={preview} alt="" className="h-full w-full object-cover opacity-60" />
              <motion.div
                className="absolute inset-x-0 h-28 bg-gradient-to-b from-transparent via-[#00E58A]/45 to-transparent"
                animate={{ top: ['-15%', '92%'] }}
                transition={{ duration: 1.7, repeat: Infinity, ease: 'easeInOut' }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#020806] via-transparent to-[#020806]/50" />
              {[0, 1, 2].map((ring) => (
                <motion.span key={ring} className="absolute left-1/2 top-16 h-28 w-28 -translate-x-1/2 rounded-full border border-[#00E58A]/40" animate={{ scale: [0.7, 1.25], opacity: [0.7, 0] }} transition={{ duration: 2.2, repeat: Infinity, delay: ring * 0.45 }} />
              ))}
            </div>
            <div className="-mt-16 relative px-5 pb-8 text-center">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#00E58A]">Аналіз фото</p>
              <p className="mt-2 font-serif text-2xl text-[#F5F7F6]">{STAGES[stage]}</p>
              <p className="mt-3 font-display text-5xl text-[#00E58A]">{progress}%</p>
              <div className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
                <motion.div className="h-full bg-[#00E58A]" animate={{ width: `${progress}%` }} />
              </div>
              <p className="mt-4 text-[12px] text-[#84958F]">{asset} · {tfLabel}</p>
            </div>
          </motion.div>
        )}

        {screen === 'result' && report && analyzedAt && preview && (
          <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            {report.status === 'insufficient' || report.direction == null ? (
              <div className="rounded-[28px] border border-amber-200/30 bg-[#06140F] p-6 text-center">
                <p className="font-serif text-2xl text-amber-100">Потрібне чіткіше фото</p>
                <p className="mt-2 text-sm leading-relaxed text-[#d7ebe3]">{report.summary}</p>
              </div>
            ) : (
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 180, damping: 16 }}
                className={`rounded-[32px] border p-6 text-center ${report.direction === 'SELL' ? 'border-rose-400/50 bg-rose-500/10 shadow-[0_0_48px_rgba(251,113,133,0.22)]' : 'border-[#00E58A]/50 bg-[#00E58A]/10 shadow-[0_0_48px_rgba(0,229,138,0.22)]'}`}
              >
                <p className="text-[11px] uppercase tracking-[0.28em] text-[#84958F]">Угода</p>
                <motion.p initial={{ y: 18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }} className={`mt-2 text-6xl ${report.direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
                  {report.direction === 'SELL' ? '↓' : '↑'}
                </motion.p>
                <p className="mt-1 font-serif text-5xl text-[#F5F7F6]">{report.direction === 'SELL' ? 'ВНИЗ' : 'ВГОРУ'}</p>
                <p className={`mt-1 text-xs tracking-[0.22em] ${report.direction === 'SELL' ? 'text-rose-200' : 'text-[#00E58A]'}`}>{report.direction}</p>
                <p className="mt-3 text-sm leading-relaxed text-[#d7ebe3]">{report.summary}</p>
                {report.strength != null && (
                  <div className="mt-4">
                    <StrengthRing value={report.strength} sell={report.direction === 'SELL'} />
                    <p className={`text-sm ${report.direction === 'SELL' ? 'text-rose-200' : 'text-[#00E58A]'}`}>Сила угоди — {report.strength}%</p>
                  </div>
                )}
                {report.weak && <p className="mt-2 text-[12px] text-amber-200">Перевага невелика, але напрям є.</p>}
              </motion.div>
            )}

            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Пара</p><p className="mt-1 text-[#F5F7F6]">{asset}</p></div>
              <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Таймфрейм</p><p className="mt-1 text-[#F5F7F6]">{tfLabel}</p></div>
              <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Експірація</p><p className="mt-1 text-[#F5F7F6]">{expiry?.label ?? '—'}</p></div>
              <div className="rounded-2xl bg-[#06140F] px-3 py-3"><p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Час</p><p className="mt-1 text-[#F5F7F6]">{pragueStamp(analyzedAt)}</p></div>
            </div>
            {expiry && <p className="text-[12px] leading-relaxed text-[#84958F]">{expiry.reason}</p>}

            <div>
              <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Твоє фото</p>
              <button type="button" onClick={() => setZoom(true)} className="relative block w-full overflow-hidden rounded-[24px] border border-white/10 bg-black">
                <img src={preview} alt="Фото з позначками" className="max-h-72 w-full object-contain" />
                {report.status === 'signal' && <ChartOverlay report={report} />}
              </button>
            </div>

            {chartBars.length >= 6 && (
              <div>
                <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Графік зі знімка</p>
                <div className="overflow-hidden rounded-[24px] border border-[#00E58A]/25 bg-[#06140F]">
                  <CandleChart bars={chartBars} resetKey={analyzedAt} />
                </div>
              </div>
            )}

            <FactorBlock title="Структура" items={report.factors.filter((factor) => factor.group === 'structure')} />
            <FactorBlock title="Свічки" items={report.factors.filter((factor) => factor.group === 'candle')} />
            <FactorBlock title="Що не зчитано з фото" items={report.factors.filter((factor) => factor.group === 'indicator')} />
            <FactorBlock title="Чому саме цей напрям" items={report.factors.filter((factor) => factor.group === 'summary')} />

            <button type="button" onClick={() => setScreen('invite')} className="w-full rounded-2xl border border-white/10 py-3 text-sm text-[#F5F7F6]">Нове фото</button>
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
              {filtered.length === 0 && <p className="px-3 py-6 text-center text-sm text-[#84958F]">Такої пари немає.</p>}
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
