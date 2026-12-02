import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';
import { useT } from '../../i18n/translations';
import { clubCopy } from '../../i18n/club-copy';
import { api, type ApiError } from '../../services/api';
import { logger } from '../../services/logger';
import { hapticFeedback, hapticSuccess } from '../../services/telegram';
import { useTelegram } from '../../hooks/useTelegram';
import { useCountdown } from '../../hooks/useCountdown';
import {
  nextMartingaleMultiplier,
  overlayNumberFromMultiplier,
  timeframeToMs,
} from '../../utils/signal-settlement';
import {
  fetchVerifiedPoPrice,
  generateLocalSignal,
  readPoLivePrice,
  refreshPoPriceBackground,
  resolveEntryPrice,
  timeoutFailure,
  recordSignalBackground,
} from '../../services/local-signal';
import { useAssetTickPrice } from '../../hooks/useAssetTickPrice';
import { logSignalEvent } from '../../services/signal-log';
import { recordClubTrade } from '../../services/club-journal';
import { SignalAnalysisLoader } from './SignalAnalysisLoader';
import { EntryWindow } from './EntryWindow';

const TIMEFRAMES = ['3s', '5s', '15s', '30s', '1m', '2m', '3m', '5m', '15m', '30m', '1h', '4h'];
const ANALYSIS_DURATION_MS = 3500;
const SIGNAL_HARD_DEADLINE_MS = 6500;
const COVERAGE_ANALYSIS_MS = 2200;

let activeSignalAbort: AbortController | null = null;

function abortActiveSignalRequest(): void {
  activeSignalAbort?.abort();
  activeSignalAbort = null;
}

function formatPrice(price: number) {
  return price.toLocaleString('uk-UA', { maximumFractionDigits: 5 });
}

export function SignalModal() {
  const {
    selectedAsset, signalPhase, signalResult, settlement, martingaleMultiplier,
    selectedTimeframe, setSelectedAsset, setSignalPhase, setSignalResult, beginSignalResult,
    setSettlement, setMartingaleMultiplier, resetSignalSession,
    setLoadingStep, loadingStep, setSelectedTimeframe, language,
    signalError, setSignalError, accessStatus, assets, signalCurrentPrice, signalLockedEntryPrice,
  } = useAppStore();
  const t = useT(language);
  const copy = clubCopy(language);
  useTelegram();
  const [loadingTitle, setLoadingTitle] = useState('');

  const liveAsset =
    selectedAsset &&
    (assets.find((a) => a.symbol === selectedAsset.symbol) ?? selectedAsset);

  const seedPrice = liveAsset?.price ?? liveAsset?.lastKnownPrice ?? null;
  const { price: modalTickPrice } = useAssetTickPrice(
    liveAsset?.symbol ?? '',
    liveAsset?.payout ?? 0,
    seedPrice,
  );
  const headerPrice = modalTickPrice ?? seedPrice;

  useEffect(() => {
    return () => abortActiveSignalRequest();
  }, []);

  useEffect(() => {
    if (!selectedAsset) return;
    void api.requestFocus(selectedAsset.symbol, 120_000).catch(() => {});
    const id = setInterval(() => {
      void api.requestFocus(selectedAsset.symbol, 120_000).catch(() => {});
    }, 1000);
    return () => clearInterval(id);
  }, [selectedAsset?.symbol]);

  useEffect(() => {
    if ((signalPhase !== 'result' && signalPhase !== 'mark') || !selectedAsset) return;
    const sym = selectedAsset.symbol;
    let cancelled = false;
    const pump = async () => {
      const price = await readPoLivePrice(sym, { network: true });
      if (cancelled || price == null) return;
      useAppStore.setState({ signalCurrentPrice: price });
    };
    void pump();
    const id = setInterval(() => void pump(), 350);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [signalPhase, selectedAsset?.symbol]);

  const { seconds } = useCountdown(
    signalPhase === 'result' ? signalResult?.expiresAt : null,
  );

  useEffect(() => {
    if (signalPhase !== 'result' || !signalResult) return;
    const expiryMs = new Date(signalResult.expiresAt).getTime();
    if (!Number.isFinite(expiryMs)) return;
    const openVerdict = () => {
      if (Date.now() < expiryMs) return;
      setSignalPhase('mark');
    };
    openVerdict();
    const id = setInterval(openVerdict, 200);
    return () => clearInterval(id);
  }, [signalPhase, signalResult, setSignalPhase]);

  useEffect(() => {
    if (signalPhase !== 'loading') return;
    const steps = t.loading;
    const stepMs = Math.max(800, Math.floor(ANALYSIS_DURATION_MS / Math.max(steps.length, 1)));
    let step = 0;
    setLoadingStep(0);
    setLoadingTitle(t.analyzingMarket);
    const interval = setInterval(() => {
      if (step < steps.length) setLoadingTitle(steps[step] ?? t.analyzingMarket);
      step++;
      setLoadingStep(step);
      if (step >= steps.length) clearInterval(interval);
    }, stepMs);
    return () => clearInterval(interval);
  }, [signalPhase, setLoadingStep, t.loading, t.analyzingMarket]);

  const handleRetry = () => {
    abortActiveSignalRequest();
    setSignalError(null);
    void handleGetSignal();
  };

  const runAnalysisAnimation = (minMs = ANALYSIS_DURATION_MS) =>
    new Promise<void>((resolve) => {
      setLoadingStep(0);
      setLoadingTitle(t.analyzingMarket);
      setTimeout(resolve, minMs);
    });

  const emitSignal = (entryPrice: number, meta?: { source?: string; storePrice?: number | null }) => {
    if (!selectedAsset) return;
    const freshAsset =
      useAppStore.getState().assets.find((a) => a.symbol === selectedAsset.symbol) ?? selectedAsset;
    const result = generateLocalSignal({
      asset: { ...freshAsset, payout: freshAsset.payout },
      timeframe: selectedTimeframe,
      entryPrice,
    });
    const durationMs = timeframeToMs(selectedTimeframe);
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 5000 + durationMs).toISOString();
    void api.requestFocus(selectedAsset.symbol, durationMs + 20_000).catch(() => {});
    beginSignalResult({ ...result, expiresAt, createdAt });
    recordSignalBackground({ ...result, expiresAt, createdAt });
    logSignalEvent('create_ok', {
      symbol: selectedAsset.symbol,
      direction: result.direction,
      entryPrice,
      source: meta?.source,
      createdAt,
      expiresAt,
      timeframe: selectedTimeframe,
      confidence: result.confidence,
    });
    hapticSuccess();
  };

  const handleGetSignal = async (opts?: { keepMultiplier?: boolean }) => {
    if (!selectedAsset) return;
    if (!accessStatus?.hasAppAccess) {
      setSignalError(t.noSignalAccess);
      return;
    }

    hapticFeedback('medium');
    abortActiveSignalRequest();
    const abort = new AbortController();
    activeSignalAbort = abort;

    setSignalError(null);
    setSignalResult(null);
    setSettlement(null);
    if (!opts?.keepMultiplier) setMartingaleMultiplier(1);
    useAppStore.setState({ signalCurrentPrice: null, signalLockedEntryPrice: null });
    setSignalPhase('loading');
    setLoadingStep(0);
    setLoadingTitle(t.analyzingMarket);
    logSignalEvent('create_start', { symbol: selectedAsset.symbol, timeframe: selectedTimeframe });

    const pricePromise = fetchVerifiedPoPrice(selectedAsset.symbol, 4500);
    let finished = false;
    const finish = (verified: Awaited<ReturnType<typeof fetchVerifiedPoPrice>>) => {
      if (finished || abort.signal.aborted) return;
      finished = true;
      const fallback = resolveEntryPrice(selectedAsset.symbol, selectedAsset);
      const price = verified.ok ? verified.data.price : fallback;
      if (price == null) {
        logSignalEvent('create_fail', { symbol: selectedAsset.symbol, code: verified.ok ? 'NO_PRICE' : verified.code });
        setSignalError(copy.priceWait);
        setSignalPhase('idle');
        hapticFeedback('heavy');
        return;
      }
      emitSignal(price, { source: verified.ok ? verified.data.source : 'screen', storePrice: fallback });
    };

    const watchdog = setTimeout(() => finish(timeoutFailure(selectedAsset.symbol)), SIGNAL_HARD_DEADLINE_MS);
    try {
      await runAnalysisAnimation(ANALYSIS_DURATION_MS);
      if (abort.signal.aborted) return;
      finish(await pricePromise);
    } catch (e) {
      if (abort.signal.aborted) return;
      logger.error('Signal', 'local generation failed', e);
      setSignalError(copy.signalFail);
      setSignalPhase('idle');
      hapticFeedback('heavy');
    } finally {
      clearTimeout(watchdog);
      if (!finished && !abort.signal.aborted) finish(timeoutFailure(selectedAsset.symbol));
      if (activeSignalAbort === abort) activeSignalAbort = null;
    }
  };

  const handleMartingaleRetry = async () => {
    if (!signalResult || !selectedAsset) return;
    const next = nextMartingaleMultiplier(martingaleMultiplier);
    if (!next) return;

    hapticFeedback('medium');
    abortActiveSignalRequest();
    setMartingaleMultiplier(next);
    setSignalPhase('loading');
    setSignalError(null);
    setSettlement(null);
    useAppStore.setState({ signalCurrentPrice: null });

    const fallbackPrice =
      useAppStore.getState().signalLockedEntryPrice ??
      signalResult.entryPrice ??
      selectedAsset.price ??
      selectedAsset.lastKnownPrice ??
      null;

    const openCover = (price: number) => {
      const durationMs = timeframeToMs(selectedTimeframe);
      const createdAt = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 5000 + durationMs).toISOString();
      const nextResult = {
        ...signalResult,
        id: `sig_${Date.now()}_cov${overlayNumberFromMultiplier(next)}`,
        entryPrice: price,
        expiresAt,
        createdAt,
      };
      recordClubTrade({
        symbol: selectedAsset.symbol,
        direction: signalResult.direction,
        entryPrice: price,
        timeframe: selectedTimeframe,
        result: 'cover',
        multiplier: next,
      });
      beginSignalResult(nextResult);
      recordSignalBackground(nextResult);
      logSignalEvent('cover_ok', { symbol: selectedAsset.symbol, entryPrice: price, multiplier: next, expiresAt });
      hapticSuccess();
    };

    try {
      refreshPoPriceBackground(selectedAsset.symbol);
      logSignalEvent('cover_start', { symbol: selectedAsset.symbol, multiplier: next });
      await runAnalysisAnimation(COVERAGE_ANALYSIS_MS);
      const verified = await fetchVerifiedPoPrice(selectedAsset.symbol, 2000);
      const coverPrice =
        (verified.ok ? verified.data.price : resolveEntryPrice(selectedAsset.symbol, selectedAsset)) ?? fallbackPrice;
      if (coverPrice == null) {
        setMartingaleMultiplier(martingaleMultiplier);
        setSignalPhase('mark');
        return;
      }
      openCover(coverPrice);
    } catch (e) {
      const err = e as ApiError;
      logger.error('Signal', 'coverage continued with the last price', err.code, err.message);
      if (fallbackPrice == null) {
        setMartingaleMultiplier(martingaleMultiplier);
        setSignalPhase('mark');
        return;
      }
      openCover(fallbackPrice);
    }
  };

  const handleMarkWin = () => {
    if (!signalResult || !selectedAsset) return;
    const entry = signalLockedEntryPrice ?? signalResult.entryPrice;
    hapticSuccess();
    recordClubTrade({
      symbol: selectedAsset.symbol,
      direction: signalResult.direction,
      entryPrice: entry,
      timeframe: signalResult.timeframe,
      result: 'win',
      multiplier: martingaleMultiplier,
    });
    setSettlement({
      outcome: 'win',
      status: martingaleMultiplier > 1 ? 'COVER_WIN' : 'WIN',
      entryPrice: entry,
      exitPrice: signalCurrentPrice,
      direction: signalResult.direction,
      multiplier: martingaleMultiplier,
      coverNeeded: false,
      settledAt: new Date().toISOString(),
    });
    setSignalPhase('settled');
  };

  const handleMarkLoss = () => {
    if (!signalResult || !selectedAsset) return;
    const entry = signalLockedEntryPrice ?? signalResult.entryPrice;
    hapticFeedback('medium');
    recordClubTrade({
      symbol: selectedAsset.symbol,
      direction: signalResult.direction,
      entryPrice: entry,
      timeframe: signalResult.timeframe,
      result: 'loss',
      multiplier: martingaleMultiplier,
    });
    setSettlement({
      outcome: 'loss',
      status: martingaleMultiplier > 1 ? 'COVER_LOSS' : 'LOSS',
      entryPrice: entry,
      exitPrice: signalCurrentPrice,
      direction: signalResult.direction,
      multiplier: martingaleMultiplier,
      coverNeeded: false,
      settledAt: new Date().toISOString(),
    });
    setSignalPhase('settled');
  };

  if (!selectedAsset || !liveAsset) return null;

  const isCall = signalResult?.direction === 'CALL';
  const nextMultiplier = nextMartingaleMultiplier(martingaleMultiplier);
  const overlayNum = overlayNumberFromMultiplier(martingaleMultiplier);
  const totalSeconds = Math.max(1, Math.round(timeframeToMs(selectedTimeframe) / 1000));
  const createdMs = signalResult?.createdAt ? new Date(signalResult.createdAt).getTime() : Date.now();
  const entryLeft = signalPhase === 'result' ? Math.max(0, Math.ceil((createdMs + 5000 - Date.now()) / 1000)) : 0;
  const clockSeconds = entryLeft > 0 ? entryLeft : seconds;
  const clockTotal = entryLeft > 0 ? 5 : totalSeconds;
  const clockLabel = `${String(Math.floor(clockSeconds / 60)).padStart(2, '0')}:${String(clockSeconds % 60).padStart(2, '0')}`;
  const entryPrice = signalLockedEntryPrice ?? signalResult?.entryPrice ?? headerPrice;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-end justify-center bg-[#010806]/80 backdrop-blur-md"
        onClick={() => { if (signalPhase === 'idle') setSelectedAsset(null); }}
      >
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 26, stiffness: 260 }}
          onClick={(e) => e.stopPropagation()}
          className="relative max-h-[94vh] w-full max-w-[430px] overflow-y-auto rounded-t-[32px] border border-emerald-300/20 bg-[#041510] px-5 pb-8 pt-4 shadow-[0_-24px_80px_rgba(16,185,129,0.18)]"
        >
          <motion.div
            className="pointer-events-none absolute -left-10 top-0 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl"
            animate={{ opacity: [0.35, 0.7, 0.35] }}
            transition={{ duration: 3.2, repeat: Infinity }}
          />
          <div className="relative mb-4 flex items-center justify-between">
            <div>
              <p className="font-display text-[10px] tracking-[0.38em] text-emerald-200/60">{copy.brand}</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="text-xl">{liveAsset.flags[0]}</span>
                {liveAsset.flags[1] && <span className="text-xl">{liveAsset.flags[1]}</span>}
                <h3 className="font-serif text-lg text-emerald-50">{liveAsset.symbol}</h3>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-right">
                <p className="text-[9px] uppercase tracking-[0.2em] text-slate-500">{copy.payoutWord}</p>
                <p className="font-display text-lg text-emerald-200">{liveAsset.payout > 0 ? `${liveAsset.payout}%` : '—'}</p>
              </div>
              <button
                type="button"
                onClick={() => { setSelectedAsset(null); resetSignalSession(); }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-300"
              >
                ✕
              </button>
            </div>
          </div>

          {signalPhase === 'idle' && signalError && (
            <div className="mb-4 rounded-3xl border border-rose-400/30 bg-rose-500/10 p-4 text-center">
              <p className="text-sm text-rose-100">{signalError}</p>
              <button type="button" onClick={handleRetry} className="mt-3 w-full rounded-2xl border border-white/10 py-3 text-sm text-white">
                {copy.tryAgainBtn}
              </button>
            </div>
          )}

          {signalPhase === 'idle' && (
            <>
              <p className="mb-3 font-display text-[10px] tracking-[0.32em] text-emerald-200/70">{copy.expiration}</p>
              <div className="mb-5 grid grid-cols-4 gap-2">
                {TIMEFRAMES.map((tf) => {
                  const active = selectedTimeframe === tf;
                  return (
                    <motion.button
                      key={tf}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setSelectedTimeframe(tf)}
                      className={`rounded-2xl py-3 text-xs font-semibold ${
                        active
                          ? 'bg-emerald-400/20 text-emerald-50 shadow-[0_0_18px_rgba(52,211,153,0.35)] ring-1 ring-emerald-300/50'
                          : 'bg-white/[0.03] text-slate-500'
                      }`}
                    >
                      {tf}
                    </motion.button>
                  );
                })}
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => void handleGetSignal()}
                className="btn-gold relative w-full overflow-hidden rounded-[22px] py-4 text-sm tracking-[0.18em]"
              >
                {copy.getSignal}
              </motion.button>
            </>
          )}

          {signalPhase === 'loading' && (
            <SignalAnalysisLoader
              steps={[...t.loading]}
              activeStep={Math.min(loadingStep, t.loading.length - 1)}
              title={loadingTitle || t.analyzingMarket}
              durationMs={ANALYSIS_DURATION_MS}
            />
          )}

          {signalPhase === 'result' && signalResult && (
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
              <div className={`border px-4 py-4 text-center ${isCall ? 'border-[#00E58A]/40 bg-[#04110c]' : 'border-rose-300/30 bg-[#12080b]'}`}>
                <p className="text-[10px] tracking-[0.28em] text-[#84958F]">{overlayNum > 0 ? copy.coverN(overlayNum) : copy.dealWord}</p>
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`font-sharp mt-2 text-[1.7rem] leading-none tracking-[0.06em] ${isCall ? 'text-[#00E58A]' : 'text-rose-200'}`}
                >
                  {isCall ? copy.buyUp : copy.sellDown}
                </motion.p>
                <p className="mt-2 font-sharp text-2xl text-[#F5F7F6]">{entryPrice != null ? formatPrice(entryPrice) : formatPrice(signalResult.entryPrice)}</p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  [copy.marketWord, signalResult.market === 'OTC' ? 'OTC' : copy.exchange],
                  [copy.timeWord, signalResult.timeframe],
                  [copy.riskWord, signalResult.confidence >= 78 ? copy.riskLow : signalResult.confidence >= 68 ? copy.riskMid : copy.riskHigh],
                  [copy.confidence, `${signalResult.confidence}%`],
                  ['RSI', String(signalResult.indicators.rsi)],
                  [copy.payoutLabel, signalResult.payout > 0 ? `${signalResult.payout}%` : '—'],
                ].map(([label, value]) => (
                  <div key={label} className="border border-white/10 bg-[#070d0b] px-3 py-2.5">
                    <p className="text-[9px] tracking-[0.16em] text-[#84958F]">{label}</p>
                    <p className="font-sharp mt-1 text-sm text-[#F5F7F6]">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 text-center">
                {entryLeft > 0 ? (
                  <EntryWindow seconds={entryLeft} label={copy.entryPoint} />
                ) : (
                  <>
                    <p className="text-[10px] tracking-[0.28em] text-[#84958F]">{copy.dealTime}</p>
                    <p className={`font-sharp mt-1 text-4xl leading-none ${seconds <= 5 ? 'text-rose-200' : 'text-[#F5F7F6]'}`}>{clockLabel}</p>
                    <div className="mx-auto mt-3 h-[2px] max-w-[220px] bg-white/10">
                      <motion.div className="h-full" animate={{ width: `${(clockTotal > 0 ? Math.max(0, Math.min(1, clockSeconds / clockTotal)) : 0) * 100}%` }} style={{ background: isCall ? '#00E58A' : '#fb7185' }} />
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}

          {signalPhase === 'mark' && signalResult && (
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
              <p className={`font-sharp text-3xl tracking-[0.1em] ${isCall ? 'text-[#00E58A]' : 'text-rose-200'}`}>{isCall ? copy.upCaps : copy.downCaps}</p>
              <p className="mt-1 font-sharp text-2xl text-[#F5F7F6]">
                {entryPrice != null ? formatPrice(entryPrice) : '—'}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button type="button" onClick={handleMarkWin} className="bg-[#00E58A] py-4 font-sharp text-sm tracking-[0.12em] text-[#04140e]">
                  {copy.dealHit}
                </button>
                {nextMultiplier ? (
                  <button type="button" onClick={() => void handleMartingaleRetry()} className="border border-[#00E58A]/50 py-4 font-sharp text-sm tracking-[0.08em] text-[#F5F7F6]">
                    {copy.coverN(overlayNumberFromMultiplier(nextMultiplier))}
                  </button>
                ) : (
                  <button type="button" onClick={handleMarkLoss} className="border border-rose-300/50 py-4 font-sharp text-sm tracking-[0.06em] text-rose-100">
                    {copy.dealMiss}
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {signalPhase === 'settled' && signalResult && settlement && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="text-center">
              {settlement.outcome === 'loss' ? (
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-rose-300/50 text-3xl text-rose-200">×</div>
              ) : (
                <motion.svg viewBox="0 0 72 72" className="mx-auto h-16 w-16" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                  <motion.circle cx="36" cy="36" r="28" fill="none" stroke="#00E58A" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} />
                  <motion.path d="M22 37.5 32 47 50 27" fill="none" stroke="#00E58A" strokeWidth="2.2" strokeLinecap="square" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25 }} />
                </motion.svg>
              )}
              <h3 className={`font-sharp mt-4 text-3xl tracking-[0.12em] ${settlement.outcome === 'loss' ? 'text-rose-200' : 'text-[#00E58A]'}`}>
                {settlement.outcome === 'loss' ? copy.dealMiss : copy.dealHit}
              </h3>
              <p className="mt-2 text-[11px] tracking-[0.22em] text-[#84958F]">{copy.addedStats}</p>
              <p className="mt-2 text-sm text-slate-400">
                {selectedAsset.symbol} · {isCall ? copy.up : copy.down} · {formatPrice(settlement.entryPrice)}
              </p>
              <button
                type="button"
                onClick={() => { abortActiveSignalRequest(); resetSignalSession(); }}
                className="mt-6 w-full rounded-[22px] border border-emerald-300/25 py-4 text-sm text-emerald-50"
              >
                {copy.newDeal}
              </button>
            </motion.div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
