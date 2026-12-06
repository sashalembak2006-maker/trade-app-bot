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
import { clubCopy } from '../../i18n/club-copy';
import { phrase } from '../../i18n/phrases';
import { EntryWindow } from '../signal/EntryWindow';

const FEATURED = ['EUR/USD OTC', 'GBP/USD OTC', 'USD/JPY OTC', 'AUD/USD OTC', 'EUR/GBP OTC', 'BTC/USD OTC', 'GOLD OTC'];

const TIMEFRAMES = [
  { id: '5s', label: '5 сек' },
  { id: '15s', label: '15 сек' },
  { id: '30s', label: '30 сек' },
  { id: '1m', label: '1 хв' },
  { id: '5m', label: '5 хв' },
  { id: '15m', label: '15 хв' },
  { id: '30m', label: '30 хв' },
  { id: '1h', label: '1 год' },
  { id: '4h', label: '4 год' },
];

const STAGES = [
  { kicker: 'SCANNING MARKET', title: 'Зчитую знімок' },
  { kicker: 'CANDLE ANALYSIS', title: 'Свічки' },
  { kicker: 'INDICATORS', title: 'Індикатори' },
  { kicker: 'MARKET STRUCTURE', title: 'Структура' },
  { kicker: 'AI DECISION', title: 'Рішення' },
  { kicker: 'SIGNAL GENERATED', title: 'Сигнал' },
];
const MIN_MS = 5000;
const ENTRY_MS = 5000;
const COVER_MS = 2200;
const MAX_BYTES = 10 * 1024 * 1024;

type Screen = 'invite' | 'scan' | 'result' | 'history';
type Phase = 'entry' | 'live' | 'choice' | 'won' | 'loss';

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

function marketQuote(symbol: string, assets: Asset[]): number {
  const clean = (value: string) => value.toUpperCase().replace(/\s*OTC\s*/g, '').replace(/\s+/g, '');
  const want = clean(symbol);
  const hit = assets.find((item) => {
    const name = clean(item.symbol);
    return item.price != null && item.price > 0 && (name === want || name.startsWith(want) || want.startsWith(name));
  });
  if (hit?.price != null && plausiblePrice(symbol, hit.price)) return hit.price;
  if (want.includes('BTC')) return 97000;
  if (want.includes('ETH')) return 3500;
  if (want.includes('XAU') || want.includes('GOLD')) return 2650;
  if (want.includes('JPY')) return 151.2;
  if (want.includes('GBP') && want.includes('USD')) return 1.2715;
  if (want.includes('AUD')) return 0.6521;
  if (want.includes('EUR') && want.includes('GBP')) return 0.8524;
  return 1.0842;
}

function plausiblePrice(symbol: string, price: number): boolean {
  const name = symbol.toUpperCase();
  if (name.includes('BTC')) return price > 8000 && price < 250000;
  if (name.includes('ETH')) return price > 400 && price < 20000;
  if (name.includes('GOLD') || name.includes('XAU')) return price > 900 && price < 6000;
  if (name.includes('JPY')) return price > 50 && price < 400;
  return price > 0.2 && price < 5;
}

function formatShown(price: number, digits: number | null): string {
  if (digits != null && digits >= 0 && digits <= 8) return price.toFixed(digits);
  return formatEntry(price);
}

function formatEntry(price: number): string {
  if (price >= 1000) return price.toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 20) return price.toFixed(3);
  return price.toFixed(5);
}

function pulseLast(bars: CandleBar[], price: number): CandleBar[] {
  if (bars.length === 0) return bars;
  const next = bars.map((bar) => ({ ...bar }));
  const last = next[next.length - 1];
  if (!last) return next;
  last.close = price;
  last.high = Math.max(last.high, price);
  last.low = Math.min(last.low, price);
  return next;
}

function dealStrength(report: ChartVisionReport): number {
  const raw = report.strength ?? 60;
  if (raw >= 74) return 78;
  if (raw >= 68) return 72;
  if (raw >= 63) return 65;
  return 60;
}

function isChartImage(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);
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

function axisPrice(report: ChartVisionReport, y: number): number | null {
  const marks = report.axis ?? [];
  if (marks.length < 2) return null;
  const meanY = marks.reduce((sum, mark) => sum + mark.y, 0) / marks.length;
  const meanP = marks.reduce((sum, mark) => sum + mark.price, 0) / marks.length;
  let num = 0;
  let den = 0;
  marks.forEach((mark) => {
    num += (mark.y - meanY) * (mark.price - meanP);
    den += (mark.y - meanY) ** 2;
  });
  if (den === 0) return null;
  const slope = num / den;
  if (!(slope < 0)) return null;
  return meanP + slope * (y - meanY);
}

function seenBars(report: ChartVisionReport, anchor: number, stepSeconds: number): CandleBar[] {
  const ys = report.bars.flatMap((bar) => [bar.open, bar.high, bar.low, bar.close]);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const span = Math.max(0.012, bottom - top);
  const band = anchor >= 1000 ? anchor * 0.0035 : anchor >= 50 ? anchor * 0.0016 : anchor * 0.0018;
  const last = report.bars[report.bars.length - 1];
  const axisLast = last ? axisPrice(report, last.close) : null;
  const trustAxis = axisLast != null && Math.abs(axisLast - anchor) / anchor < 0.004;
  const relative = (y: number) => anchor + ((last?.close ?? y) - y) / span * band;
  const priceOf = (y: number) => {
    if (!trustAxis || !last) return relative(y);
    const raw = axisPrice(report, y);
    return raw == null ? relative(y) : raw + (anchor - axisLast);
  };
  const now = Math.floor(Date.now() / 1000);
  const step = Math.max(60, stepSeconds);
  return report.bars.map((bar, index) => {
    const open = priceOf(bar.open);
    const close = priceOf(bar.close);
    const high = priceOf(Math.min(bar.high, bar.low));
    const low = priceOf(Math.max(bar.high, bar.low));
    return {
      time: now - (report.bars.length - 1 - index) * step,
      open,
      close,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      ticks: 1,
    };
  });
}

function DealTimer({ seconds, total, sell }: { seconds: number; total: number; sell: boolean }) {
  const left = total > 0 ? Math.max(0, Math.min(1, seconds / total)) : 0;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const label = `${minutes}:${String(rest).padStart(2, '0')}`;
  return (
    <div className="flex items-center gap-3">
      <p className="font-sharp w-12 text-lg leading-none tracking-wide text-[#F5F7F6]">{label}</p>
      <div className="h-[2px] flex-1 overflow-hidden bg-white/10">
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

export function AiSignalsModule({ assets, onBack, onOpenStats }: { assets: Asset[]; onBack: () => void; onOpenStats?: () => void }) {
  const language = useAppStore((state) => state.language);
  const copy = clubCopy(language);
  const ai = copy.ai;
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const applyFileRef = useRef<(file: File) => void>(() => {});
  const [dragOver, setDragOver] = useState(false);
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
  const [priceFromPhoto, setPriceFromPhoto] = useState(false);
  const [quoteDigits, setQuoteDigits] = useState<number | null>(null);
  const [pulse, setPulse] = useState(0);
  const [analysisId, setAnalysisId] = useState('');

  const pairs = useMemo(() => {
    const otc = assets.filter((item) => item.isOTC).map((item) => item.symbol);
    const merged = [...FEATURED, ...otc.filter((symbol) => !FEATURED.includes(symbol))];
    return merged.length > 0 ? merged : FEATURED;
  }, [assets]);
  const filtered = pairs.filter((symbol) => symbol.toLowerCase().includes(query.trim().toLowerCase()));
  const tfLabel = TIMEFRAMES.find((item) => item.id === timeframe)?.label ?? timeframe;
  const strength = report?.status === 'signal' ? dealStrength(report) : null;
  const tradeSeconds = Math.max(1, Math.round(dealDuration(timeframe) / 1000));
  const timerTotal = phase === 'entry' ? 5 : tradeSeconds;
  const secondsLeft = phase === 'entry' || phase === 'live' ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const shownPrice = entry == null ? null : priceFromPhoto ? entry : entry * (1 + pulse * 0.00012);
  const chartBars = report?.status === 'signal' && shownPrice != null ? seenBars(report, entry ?? shownPrice, Math.round(timeframeToMs(timeframe) / 1000)) : [];
  const liveBars = chartBars.length > 0 && shownPrice != null ? pulseLast(chartBars, shownPrice) : chartBars;

  useEffect(() => {
    if (screen !== 'result' || (phase !== 'live' && phase !== 'entry')) return;
    const id = window.setInterval(() => {
      const next = Date.now();
      setNow(next);
      setPulse(Math.sin(next / 900));
      if (next < endsAt) return;
      if (phase === 'entry') {
        setEndsAt(Date.now() + dealDuration(timeframe));
        setPhase('live');
        return;
      }
      setPhase('choice');
    }, 200);
    return () => window.clearInterval(id);
  }, [screen, phase, endsAt, timeframe]);

  const openDeal = (next: ChartVisionReport, at: string, nextCover: number) => {
    const photoPrice = next.quote != null && Number.isFinite(next.quote) && next.quote > 0 && next.quote < 1_000_000 ? next.quote : null;
    const price = photoPrice ?? marketQuote(asset, assets);
    setPriceFromPhoto(photoPrice != null);
    setQuoteDigits(photoPrice != null ? next.quoteDigits ?? null : null);
    if (nextCover === 0) setAnalysisId(`ai_${at}`);
    setReport(next);
    setAnalyzedAt(at);
    setEntry(price);
    setCover(nextCover);
    setEndsAt(Date.now() + ENTRY_MS);
    setNow(Date.now());
    setPhase('entry');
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
    if (!isChartImage(next)) {
      setError(ai.needPhoto);
      return;
    }
    if (next.size > MAX_BYTES) {
      setError(ai.tooBig);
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
  applyFileRef.current = onFile;

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (!item.type.startsWith('image/')) continue;
        const blob = item.getAsFile();
        if (!blob) continue;
        event.preventDefault();
        const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        applyFileRef.current(new File([blob], `chart-${Date.now()}.${ext}`, { type: blob.type || 'image/png' }));
        return;
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const runScan = async (title: string, waitMs: number, attempt = 0) => {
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
        analyzeImageElement(image, image.naturalWidth, image.naturalHeight, 72, attempt),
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
      const next = await runScan(ai.scan, MIN_MS);
      const at = new Date().toISOString();
      if (next.status === 'signal' && next.direction) {
        setHistory(saveChartAnalysis({
          asset,
          timeframe: tfLabel,
          direction: next.direction,
          strength: dealStrength(next),
          expiration: tfLabel,
          summary: next.direction === 'BUY' ? copy.up : copy.down,
          at,
          thumb: await thumbFromFile(file),
        }));
      }
      openDeal(next, at, 0);
    } catch {
      setError(ai.photoFailed);
      setScreen('invite');
    } finally {
      busy.current = false;
    }
  };

  const mark = (kind: 'win' | 'loss') => {
    if (!report?.direction) return;
    recordClubTrade({
      symbol: asset,
      direction: report.direction === 'BUY' ? 'CALL' : 'PUT',
      entryPrice: entry ?? 0,
      timeframe,
      expiration: tfLabel,
      signaledAt: analyzedAt ?? new Date().toISOString(),
      covers: cover,
      analysisId: analysisId || `ai_${analyzedAt ?? Date.now()}`,
      result: kind === 'win' ? 'win' : 'loss',
      multiplier: cover === 0 ? 1 : cover === 1 ? 2 : cover === 2 ? 4 : 8,
      priceKnown: entry != null,
    });
    setPhase(kind === 'win' ? 'won' : 'loss');
    if (kind === 'win') {
      if (preview) URL.revokeObjectURL(preview);
      setFile(null);
      setPreview(null);
      setZoom(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const startCover = async () => {
    if (!preview || !report?.direction || busy.current || cover >= 3) return;
    busy.current = true;
    const nextCover = cover + 1;
    try {
      const next = await runScan(copy.coverN(cover + 1), COVER_MS, nextCover);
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
        <button type="button" onClick={goBack} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-lg text-[#F5F7F6]" aria-label={copy.back}>‹</button>
        <p className="font-display text-sm tracking-[0.22em] text-[#F5F7F6]">{ai.title}</p>
        <button type="button" onClick={() => setScreen('history')} className="grid h-10 w-10 place-items-center rounded-full border border-[#00E58A]/30 text-[#00E58A]" aria-label={ai.historyAria}>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8" /><path d="M12 8v5l3 2" strokeLinecap="round" /></svg>
        </button>
      </header>

      <AnimatePresence mode="wait">
        {screen === 'history' && (
          <motion.div key="history" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2">
            <h2 className="font-sharp text-[1.35rem] tracking-[0.06em] text-[#F5F7F6]">{ai.history}</h2>
            {history.length === 0 ? (
              <p className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">{ai.noHistory}</p>
            ) : history.map((item) => (
              <div key={item.id} className="flex gap-3 rounded-2xl border border-white/10 bg-[#06140F] p-3">
                {item.thumb ? <img src={item.thumb} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <div className="h-16 w-16 rounded-xl bg-black/40" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-sans text-sm font-bold tracking-[0.02em] text-[#F5F7F6]">{item.asset}</p>
                    <p className={`text-[11px] ${item.direction === 'SELL' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
                      {item.direction === 'SELL' ? copy.down : item.direction === 'BUY' ? copy.up : ai.noDeal}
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
              <h2 className="font-sharp text-[1.35rem] leading-tight tracking-[0.04em] text-[#F5F7F6]">{ai.sendTitle}</h2>
              <p className="mt-2 font-sharp text-[13px] font-normal leading-snug tracking-[0.02em] text-[#9BB0A8]">{ai.sendText}</p>
            </div>

            {!preview ? (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragEnter={(event) => { event.preventDefault(); setDragOver(true); }}
                onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => { event.preventDefault(); setDragOver(false); onFile(event.dataTransfer.files?.[0] ?? null); }}
                className={`relative w-full overflow-hidden rounded-[28px] border bg-[#06140F] px-5 py-10 text-center shadow-[0_0_40px_rgba(0,229,138,0.08)] ${dragOver ? 'border-[#00E58A]' : 'border-[#00E58A]/35'}`}
              >
                <motion.span className="pointer-events-none absolute inset-3 rounded-[22px] border border-[#00E58A]/25" animate={{ opacity: [0.35, 0.9, 0.35] }} transition={{ duration: 2.4, repeat: Infinity }} />
                <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#00E58A]/40 bg-[#00E58A]/10 text-2xl text-[#00E58A]">↑</span>
                <p className="relative mt-4 font-sharp text-lg tracking-[0.06em] text-[#F5F7F6]">{ai.sendBtn}</p>
                <p className="relative mt-1 font-sharp text-[12px] font-normal tracking-[0.03em] text-[#9BB0A8]">{ai.sendHint}</p>
                <p className="relative mt-1 font-sharp text-[11px] font-normal tracking-[0.06em] text-[#84958F]">{ai.sendFormats}</p>
              </button>
            ) : (
              <div
                className={`overflow-hidden rounded-[28px] border bg-[#06140F] shadow-[0_0_32px_rgba(0,229,138,0.12)] ${dragOver ? 'border-[#00E58A]' : 'border-[#00E58A]/30'}`}
                onDragEnter={(event) => { event.preventDefault(); setDragOver(true); }}
                onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => { event.preventDefault(); setDragOver(false); onFile(event.dataTransfer.files?.[0] ?? null); }}
              >
                <button type="button" onClick={() => setZoom(true)} className="block w-full">
                  <img src={preview} alt={ai.photoAlt} className="max-h-72 w-full bg-black/50 object-contain" />
                </button>
                <div className="flex gap-2 p-3">
                  <button type="button" onClick={() => inputRef.current?.click()} className="flex-1 rounded-2xl border border-white/10 py-2.5 text-xs text-[#F5F7F6]">{ai.otherFile}</button>
                  <button type="button" onClick={clearPhoto} className="flex-1 rounded-2xl border border-white/10 py-2.5 text-xs text-rose-200">{ai.remove}</button>
                </div>
                <p className="px-3 pb-3 text-center text-[11px] text-[#84958F]">{ai.pasteHint}</p>
              </div>
            )}
            <input ref={inputRef} type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp" className="hidden" onChange={(event) => { onFile(event.target.files?.[0] ?? null); event.target.value = ''; }} />
            {error && <p className="text-xs text-rose-300">{error}</p>}

            <button type="button" onClick={() => setPairOpen(true)} className="flex w-full items-center justify-between rounded-[24px] border border-white/10 bg-[#06140F] px-4 py-4 text-left">
              <span>
                <span className="block text-[10px] uppercase tracking-[0.16em] text-[#84958F]">{ai.pairOnPhoto}</span>
                <span className="mt-1 block font-sharp text-[15px] tracking-[0.06em] text-[#F5F7F6]">{asset}</span>
              </span>
              <span className="rounded-full border border-[#00E58A]/40 px-3 py-1 text-[11px] text-[#00E58A]">{ai.change}</span>
            </button>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {FEATURED.map((symbol) => (
                <button key={symbol} type="button" onClick={() => setAsset(symbol)} className={`shrink-0 rounded-full px-3 py-2 font-sharp text-[12px] tracking-[0.06em] ${asset === symbol ? 'bg-[#00E58A] text-[#04140e]' : 'bg-[#06140F] text-[#C9DDD4]'}`}>
                  {symbol.replace(' OTC', '')}
                </button>
              ))}
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#84958F]">{ai.dealDuration}</p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {TIMEFRAMES.map((item) => (
                  <button key={item.id} type="button" onClick={() => setTimeframe(item.id)} className={`border py-2.5 font-sharp text-[12px] tracking-[0.04em] ${timeframe === item.id ? 'border-[#00E58A] bg-[#00E58A]/10 text-[#00E58A] shadow-[0_0_16px_rgba(0,229,138,0.16)]' : 'border-white/10 text-[#84958F]'}`}>
                    {copy.tf[item.id as keyof typeof copy.tf] ?? item.label}
                  </button>
                ))}
              </div>
            </div>

            <button type="button" disabled={!file} onClick={() => void run()} className="w-full rounded-[22px] bg-[#00E58A] py-4 text-sm font-semibold tracking-[0.12em] text-[#04140e] shadow-[0_10px_30px_rgba(0,229,138,0.25)] disabled:bg-[#12352a] disabled:text-[#84958F] disabled:shadow-none">
              {ai.analyze}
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
                  <p className="text-[10px] tracking-[0.28em] text-[#00E58A]">{ai.stages[stage]?.kicker ?? scanTitle}</p>
                  <p className="font-sharp mt-1 text-2xl tracking-wide text-[#F5F7F6]">{ai.stages[stage]?.title}</p>
                </div>
              </div>
              <div className="mt-3 h-[2px] bg-white/10">
                <motion.div className="h-full bg-[#00E58A]" animate={{ width: `${progress}%` }} />
              </div>
            </div>
          </motion.div>
        )}

        {screen === 'result' && report && analyzedAt && (
          <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            {!report.direction ? (
              <div className="border border-white/15 bg-[#070d0b] px-4 py-6">
                <p className="font-sharp text-2xl tracking-wide text-[#F5F7F6]">{ai.candlesFailed}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#84958F]">{phrase(language, report.summary)}</p>
                <p className="mt-3 text-sm text-[#F5F7F6]">{ai.marketPrice}: {shownPrice != null ? formatShown(shownPrice, priceFromPhoto ? quoteDigits : null) : '—'}</p>
                <button type="button" onClick={() => setScreen('invite')} className="mt-4 w-full border border-white/15 py-3 text-sm text-[#F5F7F6]">{ai.newAnalysisBtn}</button>
              </div>
            ) : phase === 'won' || phase === 'loss' ? (
              <div className={`border px-4 py-10 text-center ${phase === 'won' ? 'border-[#00E58A]/40 bg-[#04110c] shadow-[0_0_48px_rgba(0,229,138,0.16)]' : 'border-rose-300/30 bg-[#12080b]'}`}>
                {phase === 'won' ? (
                  <motion.svg viewBox="0 0 72 72" className="mx-auto h-20 w-20" initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 16 }}>
                    <motion.circle cx="36" cy="36" r="28" fill="none" stroke="#00E58A" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} />
                    <motion.path d="M22 37.5 32 47 50 27" fill="none" stroke="#00E58A" strokeWidth="2.2" strokeLinecap="square" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25 }} />
                  </motion.svg>
                ) : (
                  <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-rose-300/50 text-3xl text-rose-200">×</motion.div>
                )}
                <p className={`font-sharp mt-5 text-3xl tracking-[0.08em] ${phase === 'won' ? 'text-[#00E58A]' : 'text-rose-100'}`}>
                  {phase === 'won' ? copy.dealHit : copy.dealMiss}
                </p>
                <p className="mt-2 text-[11px] tracking-[0.2em] text-[#84958F]">{ai.resultAdded}</p>
                <p className="mt-4 text-sm text-[#F5F7F6]"><span className="font-sans font-bold tracking-[0.02em]">{asset}</span> · {sell ? copy.down : copy.up} · {shownPrice != null ? formatShown(shownPrice, priceFromPhoto ? quoteDigits : null) : ''}</p>
                {cover > 0 && <p className="mt-1 text-[11px] text-[#84958F]">{copy.coversCount(cover)}</p>}
                <div className="mt-6 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setScreen('invite'); setCover(0); }} className="border border-white/15 py-3 text-[11px] tracking-[0.12em] text-[#F5F7F6]">{ai.newAnalysis}</button>
                  <button type="button" onClick={() => onOpenStats?.()} className="bg-[#00E58A] py-3 text-[11px] tracking-[0.12em] text-[#04140e]">{ai.statistics}</button>
                </div>
              </div>
            ) : (
              <>
                <div className="overflow-hidden border border-white/15 bg-[#070d0b]">
                  <div className={`h-[2px] ${sell ? 'bg-rose-400' : 'bg-[#00E58A]'}`} />
                  <div className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className={cover > 0 ? 'text-[10px] tracking-[0.22em] text-[#84958F]' : 'font-sans text-[13px] font-bold tracking-[0.04em] text-[#F5F7F6]'}>{cover > 0 ? copy.coverN(cover) : asset}</p>
                        <p className="mt-1 text-[10px] tracking-[0.14em] text-[#84958F]">{copy.marketWord}</p>
                        <motion.p
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="font-sharp mt-1 text-[2rem] leading-none tracking-wide text-[#F5F7F6]"
                        >
                          {shownPrice != null ? formatShown(shownPrice, priceFromPhoto ? quoteDigits : null) : '—'}
                        </motion.p>
                      </div>
                      <div className="pt-4 text-right">
                        <p className={`font-sharp text-[1.35rem] leading-none tracking-[0.12em] ${sell ? 'text-rose-300' : 'text-[#00E58A]'}`}>
                          {sell ? copy.downCaps : copy.upCaps}
                        </p>
                        <p className="mt-2 text-[11px] text-[#84958F]">{copy.strength(strength ?? 60)}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-[12px] leading-snug text-[#84958F]">{sell ? copy.entryDown : copy.entryUp}</p>
                    <p className="mt-2 text-[11px] text-[#84958F]">{tfLabel} · {pragueStamp(analyzedAt)}</p>
                    {phase === 'entry' && (
                      <div className="mt-3">
                        <EntryWindow seconds={secondsLeft} label={copy.entryPoint} />
                      </div>
                    )}
                    {phase === 'live' && (
                      <div className="mt-3">
                        <p className="mb-2 text-[10px] tracking-[0.2em] text-[#84958F]">{copy.dealTime}</p>
                        <DealTimer seconds={secondsLeft} total={timerTotal} sell={sell} />
                      </div>
                    )}
                  </div>
                </div>

                {phase === 'choice' && (
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => mark('win')} className="bg-[#00E58A] py-4 font-sharp text-sm tracking-[0.12em] text-[#04140e]">{copy.dealHit}</button>
                    {cover < 3 ? (
                      <button type="button" onClick={() => void startCover()} className="border border-[#00E58A]/50 py-4 font-sharp text-sm tracking-[0.08em] text-[#F5F7F6]">{copy.coverN(cover + 1)}</button>
                    ) : (
                      <button type="button" onClick={() => mark('loss')} className="border border-rose-300/50 py-4 font-sharp text-sm tracking-[0.06em] text-rose-100">{copy.dealMiss}</button>
                    )}
                  </div>
                )}

                {liveBars.length >= 2 && (
                  <div className="overflow-hidden border border-white/10 bg-[#070d0b]">
                    <p className="px-3 pt-3 text-[10px] tracking-[0.16em] text-[#84958F]">{ai.candles}</p>
                    <CandleChart bars={liveBars} resetKey={`${analyzedAt}:${cover}`} className="h-56" marker={report.direction} sell={sell} />
                  </div>
                )}

                <section className="border border-white/10 bg-[#070d0b] px-4 py-3">
                  <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">{ai.breakdown}</p>
                  <div className="mt-2 space-y-1">
                    {report.factors.filter((factor) => factor.group !== 'indicator').slice(0, 4).map((factor) => (
                      <p key={factor.title} className="text-[12px] text-[#d7ebe3]">{phrase(language, factor.title)} · {phrase(language, factor.result)}</p>
                    ))}
                  </div>
                  <p className="mt-3 text-[12px] leading-snug text-[#84958F]">{sell ? copy.entryDown : copy.entryUp}</p>
                  {report.indicators.some((item) => item.value !== 'немає на знімку') && (
                    <>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {report.indicators.filter((item) => item.value !== 'немає на знімку').map((item) => (
                          <span key={item.name} className="border border-white/10 px-2 py-1 text-[10px] tracking-wide text-[#F5F7F6]">
                            {item.name} {phrase(language, item.value)}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2 text-[10px] text-[#84958F]">{ai.visibleOnly}</p>
                    </>
                  )}
                </section>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {pairOpen && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-3">
          <div className="max-h-[78vh] w-full max-w-[430px] overflow-hidden rounded-[28px] border border-[#00E58A]/25 bg-[#06140F]">
            <div className="flex items-center justify-between px-4 pt-4">
              <p className="font-sharp text-lg tracking-[0.06em] text-[#F5F7F6]">{ai.pairOnPhoto}</p>
              <button type="button" onClick={() => setPairOpen(false)} className="text-sm text-[#84958F]">{copy.close}</button>
            </div>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={ai.findPair} className="mx-4 mt-3 w-[calc(100%-2rem)] rounded-2xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-[#F5F7F6] outline-none" />
            <div className="mt-3 max-h-[52vh] space-y-1 overflow-y-auto px-3 pb-4">
              {filtered.map((symbol) => (
                <button key={symbol} type="button" onClick={() => { setAsset(symbol); setPairOpen(false); setQuery(''); }} className={`flex w-full items-center justify-between rounded-2xl px-3 py-3 text-left text-sm ${symbol === asset ? 'bg-[#00E58A]/15 text-[#00E58A]' : 'text-[#F5F7F6]'}`}>
                  <span className="font-sharp tracking-[0.04em]">{symbol}</span>
                  {symbol === asset && <span>✓</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {zoom && preview && (
        <button type="button" onClick={() => setZoom(false)} className="fixed inset-0 z-[120] flex items-center justify-center bg-black/92 p-4">
          <img src={preview} alt={ai.zoomAlt} className="max-h-full max-w-full object-contain" />
        </button>
      )}
    </div>
  );
}
