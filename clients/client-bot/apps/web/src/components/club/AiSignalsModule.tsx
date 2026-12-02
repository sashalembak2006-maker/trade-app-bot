import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { Asset } from '../../types';
import { analyzeImageElement, recommendExpiration, type ChartFactor, type ChartVisionReport } from '../../services/chart-vision';
import { readChartHistory, saveChartAnalysis, type SavedChartAnalysis } from '../../services/ai-signal-history';

const BASE_ASSETS = [
  'EUR/USD OTC',
  'GBP/USD OTC',
  'AUD/USD OTC',
  'USD/JPY OTC',
  'USD/CHF OTC',
  'EUR/GBP OTC',
  'BTC/USD',
  'ETH/USD',
  'XAU/USD',
];

const TIMEFRAMES = [
  { id: '1m', label: '1 хв' },
  { id: '3m', label: '3 хв' },
  { id: '5m', label: '5 хв' },
  { id: '15m', label: '15 хв' },
  { id: '30m', label: '30 хв' },
  { id: '1h', label: '1 год' },
  { id: '4h', label: '4 год' },
];

const DEPTHS = [
  { id: 'short', label: 'Короткостроковий' },
  { id: 'mid', label: 'Середньостроковий' },
  { id: 'full', label: 'Детальний' },
] as const;

const STAGES = [
  'Завантаження та розпізнавання графіка',
  'Визначення структури ринку',
  'Аналіз свічок та їхніх тіней',
  'Перевірка технічних індикаторів',
  'Пошук рівнів підтримки та опору',
  'Визначення напрямку',
  'Розрахунок експірації',
];

const MIN_MS = 5000;
const MAX_BYTES = 10 * 1024 * 1024;

type Depth = (typeof DEPTHS)[number]['id'];
type Screen = 'setup' | 'scan' | 'result' | 'history';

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

function FactorBlock({ title, items }: { title: string; items: ChartFactor[] }) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-[24px] border border-white/10 bg-[#06140F] p-4">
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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image'));
    image.src = src;
  });
}

function StrengthRing({ value, sell }: { value: number; sell: boolean }) {
  const r = 28;
  const c = 2 * Math.PI * r;
  const dash = (value / 100) * c;
  const color = sell ? '#fb7185' : '#00E58A';
  return (
    <svg viewBox="0 0 72 72" className="mx-auto h-16 w-16">
      <circle cx="36" cy="36" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
      <circle cx="36" cy="36" r={r} fill="none" stroke={color} strokeWidth="4" strokeDasharray={`${dash} ${c - dash}`} strokeLinecap="round" transform="rotate(-90 36 36)" />
    </svg>
  );
}

function ChartOverlay({ report }: { report: ChartVisionReport }) {
  const pts = report.overlay.points;
  const line = pts.map((point) => `${point.x * 100},${point.y * 100}`).join(' ');
  const up = report.direction === 'BUY';
  const down = report.direction === 'SELL';
  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none">
      <line x1="0" x2="100" y1={report.overlay.upper * 100} y2={report.overlay.upper * 100} stroke="#00E58A" strokeOpacity="0.45" strokeDasharray="2 2" />
      <line x1="0" x2="100" y1={report.overlay.lower * 100} y2={report.overlay.lower * 100} stroke="#fb7185" strokeOpacity="0.45" strokeDasharray="2 2" />
      {pts.length > 1 && <polyline points={line} fill="none" stroke="#d1fae5" strokeWidth="1.2" />}
      {up && <path d={`M${report.overlay.arrowX * 100} 62 V28 M${report.overlay.arrowX * 100 - 8} 38 L${report.overlay.arrowX * 100} 28 L${report.overlay.arrowX * 100 + 8} 38`} fill="none" stroke="#00E58A" strokeWidth="1.6" />}
      {down && <path d={`M${report.overlay.arrowX * 100} 34 V68 M${report.overlay.arrowX * 100 - 8} 58 L${report.overlay.arrowX * 100} 68 L${report.overlay.arrowX * 100 + 8} 58`} fill="none" stroke="#fb7185" strokeWidth="1.6" />}
    </svg>
  );
}

export function AiSignalsModule({ assets, onBack }: { assets: Asset[]; onBack: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [screen, setScreen] = useState<Screen>('setup');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const [error, setError] = useState('');
  const [asset, setAsset] = useState(BASE_ASSETS[0] ?? 'EUR/USD OTC');
  const [timeframe, setTimeframe] = useState('5m');
  const [depth, setDepth] = useState<Depth>('full');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState(0);
  const [report, setReport] = useState<ChartVisionReport | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedChartAnalysis[]>(() => readChartHistory());
  const busy = useRef(false);

  const options = useMemo(() => {
    const extra = assets.map((item) => item.symbol).filter((symbol) => !BASE_ASSETS.includes(symbol));
    return [...BASE_ASSETS, ...extra];
  }, [assets]);

  const tfLabel = TIMEFRAMES.find((item) => item.id === timeframe)?.label ?? timeframe;
  const expiry = report?.status === 'signal' ? recommendExpiration(timeframe, depth, report.volatility === 'elevated') : null;
  const structureFactors = report?.factors.filter((factor) => factor.group === 'structure') ?? [];
  const candleFactors = report?.factors.filter((factor) => factor.group === 'candle') ?? [];
  const indicatorFactors = report?.factors.filter((factor) => factor.group === 'indicator') ?? [];
  const summaryFactor = report?.factors.find((factor) => factor.group === 'summary');

  const clearPhoto = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setError('');
    setReport(null);
  };

  const onFile = (next: File | null) => {
    if (!next) return;
    const okType = ['image/jpeg', 'image/png', 'image/webp'].includes(next.type);
    if (!okType) {
      setError('Потрібен файл JPG, PNG або WEBP.');
      return;
    }
    if (next.size > MAX_BYTES) {
      setError('Файл більший за 10 МБ.');
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setError('');
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setReport(null);
  };

  const run = async () => {
    if (!file || !preview || busy.current) return;
    busy.current = true;
    setScreen('scan');
    setProgress(4);
    setStage(0);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const visual = Math.min(92, Math.round((elapsed / MIN_MS) * 92));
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
      setError('Графік не вдалося прочитати. Завантажте інше фото.');
      setScreen('setup');
    } finally {
      window.clearInterval(timer);
      busy.current = false;
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <button type="button" onClick={() => (screen === 'setup' ? onBack() : setScreen('setup'))} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-[#F5F7F6]" aria-label="Назад">
          ‹
        </button>
        <p className="font-display text-sm tracking-[0.18em] text-[#F5F7F6]">AI СИГНАЛИ</p>
        <button type="button" onClick={() => setScreen('history')} className="grid h-9 w-9 place-items-center rounded-full border border-[#00E58A]/30 text-[#00E58A]" aria-label="Історія">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v5l3 2" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      {screen === 'history' && (
        <div className="space-y-2">
          <h2 className="font-serif text-xl text-[#F5F7F6]">Історія аналізів</h2>
          {history.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">Збережених аналізів ще немає.</p>
          ) : history.map((item) => (
            <div key={item.id} className="flex gap-3 rounded-2xl border border-white/10 bg-[#06140F] p-3">
              {item.thumb ? <img src={item.thumb} alt="" className="h-16 w-20 rounded-xl object-cover" /> : <div className="h-16 w-20 rounded-xl bg-black/40" />}
              <div>
                <p className="text-sm text-[#F5F7F6]">{item.asset}</p>
                <p className="text-[11px] text-[#84958F]">{item.timeframe} · {pragueStamp(item.at)}</p>
                <p className={`mt-1 text-[11px] ${item.direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
                  {item.direction === 'BUY' ? 'Вгору' : item.direction === 'SELL' ? 'Вниз' : 'Потрібне чіткіше фото'}
                  {item.expiration ? ` · ${item.expiration}` : ''}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {screen === 'setup' && (
        <>
          <div>
            <h2 className="font-serif text-2xl text-[#F5F7F6]">Завантаж свій графік</h2>
            <p className="mt-1 text-sm text-[#84958F]">Отримай напрямок для бінарної експірації за свічками на фото.</p>
          </div>
          {!preview ? (
            <button type="button" onClick={() => inputRef.current?.click()} className="w-full rounded-[24px] border border-dashed border-[#00E58A]/40 bg-[#06140F] px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[#F5F7F6]">Завантажити графік</p>
              <p className="mt-1 text-[11px] text-[#84958F]">JPG, PNG, WEBP · до 10 МБ</p>
            </button>
          ) : (
            <div className="overflow-hidden rounded-[24px] border border-[#00E58A]/25 bg-[#06140F]">
              <button type="button" onClick={() => setZoom(true)} className="block w-full">
                <img src={preview} alt="Графік" className="max-h-64 w-full object-contain bg-black/40" />
              </button>
              <div className="flex gap-2 p-3">
                <button type="button" onClick={() => inputRef.current?.click()} className="flex-1 rounded-xl border border-white/10 py-2 text-[11px] text-[#F5F7F6]">Замінити</button>
                <button type="button" onClick={clearPhoto} className="flex-1 rounded-xl border border-white/10 py-2 text-[11px] text-rose-200">Видалити</button>
              </div>
            </div>
          )}
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => onFile(event.target.files?.[0] ?? null)} />
          {error && <p className="text-xs text-rose-300">{error}</p>}

          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Торговий актив</span>
            <select value={asset} onChange={(event) => setAsset(event.target.value)} className="mt-2 w-full rounded-2xl border border-white/10 bg-[#06140F] px-3 py-3 text-sm text-[#F5F7F6] outline-none">
              {options.map((symbol) => <option key={symbol}>{symbol}</option>)}
            </select>
          </label>

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Таймфрейм</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {TIMEFRAMES.map((item) => (
                <button key={item.id} type="button" onClick={() => setTimeframe(item.id)} className={`rounded-2xl py-3 text-xs font-semibold ${timeframe === item.id ? 'bg-[#00E58A]/20 text-[#00E58A] ring-1 ring-[#00E58A]/50' : 'bg-[#06140F] text-[#84958F]'}`}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">Тип аналізу</p>
            <div className="mt-2 flex flex-col gap-2">
              {DEPTHS.map((item) => (
                <button key={item.id} type="button" onClick={() => setDepth(item.id)} className={`rounded-2xl px-3 py-3 text-left text-sm ${depth === item.id ? 'bg-[#00E58A]/15 text-[#F5F7F6] ring-1 ring-[#00E58A]/40' : 'bg-[#06140F] text-[#84958F]'}`}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <button type="button" disabled={!file} onClick={() => void run()} className="w-full rounded-[22px] bg-[#00E58A] py-4 text-sm font-semibold tracking-[0.08em] text-[#04140e] disabled:opacity-40">
            ПРОВЕСТИ AI-АНАЛІЗ
          </button>
          <p className="text-center text-[11px] leading-relaxed text-[#84958F]">
            Напрям береться зі свічок, тіней і структури графіка. Експірація дорівнює кільком свічкам обраного таймфрейму. Індикатори без OHLC не вигадуються.
          </p>
        </>
      )}

      {screen === 'scan' && (
        <div className="rounded-[28px] border border-[#00E58A]/25 bg-[#06140F] px-4 py-8 text-center">
          <div className="relative mx-auto h-40 w-40">
            {[0, 1, 2].map((ring) => (
              <motion.span
                key={ring}
                className="absolute inset-0 rounded-full border border-[#00E58A]/30"
                animate={{ rotate: 360, scale: [0.82 + ring * 0.06, 1, 0.82 + ring * 0.06] }}
                transition={{ duration: 3 + ring, repeat: Infinity, ease: 'linear' }}
              />
            ))}
            <div className="absolute inset-8 grid place-items-center rounded-full bg-[#00E58A]/10 text-xs tracking-[0.2em] text-[#00E58A]">AI</div>
          </div>
          <div className="relative mx-auto mt-6 h-8 w-48">
            {Array.from({ length: 7 }, (_, i) => (
              <motion.span
                key={i}
                className="absolute top-1/2 h-1 w-1 rounded-full bg-[#00E58A]"
                style={{ left: `${8 + i * 13}%` }}
                animate={{ y: [6, -10, 6], opacity: [0.25, 1, 0.25] }}
                transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.12 }}
              />
            ))}
          </div>
          <p className="mt-4 font-serif text-xl text-[#F5F7F6]">{STAGES[stage]}</p>
          <p className="mt-2 text-3xl text-[#00E58A]">{progress}%</p>
          <div className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-[#00E58A]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {screen === 'result' && report && analyzedAt && preview && (
        <div className="space-y-3">
          {report.status === 'insufficient' ? (
            <div className="rounded-[24px] border border-amber-200/30 bg-[#06140F] p-5 text-center">
              <p className="font-serif text-2xl text-amber-100">Потрібне чіткіше фото</p>
              <p className="mt-2 text-sm leading-relaxed text-[#d7ebe3]">{report.summary}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-[#84958F]">Завантажте графік, де свічки зелені й червоні та стоять окремо, або передайте свічки OHLC. Напрям і значення індикаторів без цих даних не вигадуються.</p>
            </div>
          ) : (
            <div className={`rounded-[28px] border p-6 text-center ${report.direction === 'SELL' ? 'border-rose-400/50 bg-rose-500/10 shadow-[0_0_36px_rgba(251,113,133,0.2)]' : 'border-[#00E58A]/50 bg-[#00E58A]/10 shadow-[0_0_36px_rgba(0,229,138,0.2)]'}`}>
              <p className={`text-4xl ${report.direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>{report.direction === 'SELL' ? '↓' : '↑'}</p>
              <p className={`mt-1 font-serif text-4xl ${report.direction === 'SELL' ? 'text-rose-50' : 'text-[#F5F7F6]'}`}>{report.direction === 'SELL' ? 'ВНИЗ' : 'ВГОРУ'}</p>
              <p className="mt-2 text-sm text-[#d7ebe3]">{report.summary}</p>
              {report.strength != null && (
                <div className="mt-3">
                  <StrengthRing value={report.strength} sell={report.direction === 'SELL'} />
                  <p className={`text-sm ${report.direction === 'SELL' ? 'text-rose-200' : 'text-[#00E58A]'}`}>Оцінка сили сигналу — {report.strength}%</p>
                </div>
              )}
              {report.weak && <p className="mt-2 text-[12px] text-amber-200">Підтвердження слабке: перевага невелика.</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-2xl bg-[#06140F] px-3 py-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Актив</p>
              <p className="mt-1 text-[#F5F7F6]">{asset}</p>
            </div>
            <div className="rounded-2xl bg-[#06140F] px-3 py-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Таймфрейм</p>
              <p className="mt-1 text-[#F5F7F6]">{tfLabel}</p>
            </div>
            <div className="rounded-2xl bg-[#06140F] px-3 py-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Експірація</p>
              <p className="mt-1 text-[#F5F7F6]">{expiry?.label ?? '—'}</p>
            </div>
            <div className="rounded-2xl bg-[#06140F] px-3 py-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[#84958F]">Час сигналу</p>
              <p className="mt-1 text-[#F5F7F6]">{pragueStamp(analyzedAt)}</p>
            </div>
          </div>
          {expiry && <p className="text-[12px] leading-relaxed text-[#84958F]">{expiry.reason}</p>}
          <button type="button" onClick={() => setZoom(true)} className="relative block w-full overflow-hidden rounded-[24px] border border-white/10 bg-black">
            <img src={preview} alt="Графік з позначками" className="max-h-72 w-full object-contain" />
            {report.status === 'signal' && <ChartOverlay report={report} />}
          </button>
          <FactorBlock title="Детальний аналіз AI" items={structureFactors} />
          <FactorBlock title="Свічкові підтвердження" items={candleFactors} />
          <FactorBlock title="Індикатори" items={indicatorFactors} />
          {summaryFactor && <FactorBlock title="Підсумок" items={[summaryFactor]} />}
          <p className="text-[12px] leading-relaxed text-[#84958F]">Оцінка сили показує узгодженість факторів на цьому графіку. Вона не є ймовірністю прибутку.</p>
          <button type="button" onClick={() => setScreen('setup')} className="w-full rounded-2xl border border-white/10 py-3 text-sm text-[#F5F7F6]">Новий аналіз</button>
        </div>
      )}

      {zoom && preview && (
        <button type="button" onClick={() => setZoom(false)} className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-4">
          <img src={preview} alt="Графік на весь екран" className="max-h-full max-w-full object-contain" />
        </button>
      )}
    </div>
  );
}
