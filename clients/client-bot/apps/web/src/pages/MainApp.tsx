import { useEffect, useState } from 'react';
import { clubJournalStats, readClubJournal, subscribeClubJournal, type ClubTrade } from '../services/club-journal';
import { motion } from 'framer-motion';
import type { AccessStatus } from '../services/api';
import { AccessGate } from './AccessGate';
import { WelcomeSplash, hasSeenWelcome } from '../components/onboarding/WelcomeSplash';
import { GoldBackground } from '../components/layout/GoldBackground';
import { GoldParticles } from '../components/layout/GoldParticles';
import { Header } from '../components/layout/Header';
import { ExpandableSection } from '../components/ui/ExpandableSection';
import { ActivesSection } from '../components/sections/ActivesSection';
import { LearningSection } from '../components/sections/LearningSection';
import { CalculatorSection } from '../components/sections/CalculatorSection';
import { NewsSection } from '../components/sections/NewsSection';
import { IndicatorsSection } from '../components/sections/IndicatorsSection';
import { MarketAnalysisSection } from '../components/sections/MarketAnalysisSection';
import { SignalModal } from '../components/signal/SignalModal';
import { VipModal } from '../components/vip/VipModal';
import { useAppStore } from '../store/useAppStore';
import { useT } from '../i18n/translations';
import { useWebSocket } from '../hooks/useWebSocket';
import { api } from '../services/api';
import { logger } from '../services/logger';

type AppTab = 'market' | 'learn' | 'profile';

interface MainAppProps {
  limited?: boolean;
  access?: AccessStatus | null;
  telegramId?: number;
  apiError?: string;
  onRefreshAccess?: () => Promise<unknown>;
}

export function MainApp({ limited = false, access, telegramId, apiError, onRefreshAccess }: MainAppProps) {
  const { language, setAssets, setMarketStatus, accessStatus, userProfile, setShowVipModal } = useAppStore();
  const [showRegistration, setShowRegistration] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [tab, setTab] = useState<AppTab>('market');
  const [journal, setJournal] = useState<ClubTrade[]>(() => readClubJournal());
  const effectiveLimited = limited || !accessStatus?.hasAppAccess;
  const stats = clubJournalStats(journal);
  const t = useT(language);
  useWebSocket();

  useEffect(() => {
    if (!telegramId) return;
    if (hasSeenWelcome(telegramId)) return;
    const isNewcomer = (userProfile?.signalCount ?? 0) === 0;
    if (isNewcomer || userProfile == null) {
      setShowWelcome(true);
    }
  }, [telegramId, userProfile?.signalCount, userProfile]);

  useEffect(() => subscribeClubJournal(() => setJournal(readClubJournal())), []);

  useEffect(() => {
    let cancelled = false;
    api
      .getAssets()
      .then(({ assets, dataSource }) => {
        if (cancelled) return;
        setMarketStatus(dataSource);
        setAssets(assets);
        logger.info('Assets', `loaded ${assets.length} (${dataSource.mode})`);
      })
      .catch(async (e) => {
        logger.error('Assets', 'load failed', e);
        if (cancelled) return;
        try {
          const status = await api.getMarketStatus();
          if (cancelled) return;
          setMarketStatus(status);
          if (status.mode === 'live') {
            setAssets([]);
            return;
          }
        } catch { /* fall through */ }
        if (import.meta.env.DEV) {
          import('../services/fallback-assets').then((m) => {
            setMarketStatus({ mode: 'mock', configured: true, source: 'fallback' });
            setAssets(m.FALLBACK_ASSETS);
          });
        } else {
          setMarketStatus({ mode: 'unconfigured', configured: false, source: 'none' });
          setAssets([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [setAssets, setMarketStatus]);

  const signalPhase = useAppStore((s) => s.signalPhase);

  // Poll assets — pause during signal load (Telegram WebView ~6 connections).
  useEffect(() => {
    if (signalPhase === 'loading') return;

    const reloadAssets = () => {
      api
        .getAssets()
        .then(({ assets, dataSource }) => {
          setMarketStatus(dataSource);
          setAssets(assets);
        })
        .catch(() => { /* keep last assets */ });
    };

    reloadAssets();
    const busy = signalPhase === 'result' || signalPhase === 'settling';
    const intervalMs = busy ? 500 : 150;
    const id = setInterval(reloadAssets, intervalMs);
    return () => clearInterval(id);
  }, [setMarketStatus, setAssets, signalPhase]);

  useEffect(() => {
    const poll = () => {
      api.getMarketStatus().then(setMarketStatus).catch(() => { /* keep last */ });
    };
    poll();
    const id = setInterval(poll, 10_000);
    return () => clearInterval(id);
  }, [setMarketStatus]);

  const tabs: { id: AppTab; label: string }[] = [
    { id: 'market', label: 'Ринок' },
    { id: 'learn', label: 'Зал' },
    { id: 'profile', label: 'Профіль' },
  ];

  return (
    <div className="relative min-h-full bg-prime-bg">
      {showWelcome && (
        <WelcomeSplash
          language={language}
          telegramId={telegramId}
          onDone={() => setShowWelcome(false)}
        />
      )}
      <GoldBackground />
      <GoldParticles />

      <div className="relative z-10 mx-auto min-h-full w-full max-w-[430px]">
        <Header />
        <main className="px-4 py-4 pb-28">
          {tab === 'market' && (
            <motion.div key="market" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <p className="mb-3 font-serif text-lg text-emerald-50/90">Оберіть пару</p>
              <ActivesSection />
            </motion.div>
          )}
          {tab === 'learn' && (
            <motion.div key="learn" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <p className="font-serif text-lg text-emerald-50/90">Зал</p>
              <ExpandableSection id="learning" title={t.learning}><LearningSection /></ExpandableSection>
              <ExpandableSection id="analysis" title={t.analysis}><MarketAnalysisSection /></ExpandableSection>
              <ExpandableSection id="indicators" title={t.indicators}><IndicatorsSection /></ExpandableSection>
              <ExpandableSection id="news" title={t.news}><NewsSection /></ExpandableSection>
              <ExpandableSection id="calculator" title={t.calculator}><CalculatorSection /></ExpandableSection>
            </motion.div>
          )}
          {tab === 'profile' && (
            <motion.div key="profile" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <p className="font-serif text-lg text-emerald-50/90">Профіль</p>
              <div className="glass rounded-3xl p-5">
                <p className="font-display text-xs tracking-[0.28em] text-prime-gold">КЛУБ ДАМІРА</p>
                <p className="mt-2 text-sm text-slate-300">{userProfile?.firstName ?? 'Гість'}</p>
                <p className="mt-1 text-[11px] text-slate-500">Статус: {accessStatus?.status ?? '—'}</p>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl bg-black/30 p-3">
                    <p className="font-display text-xl text-emerald-100">{stats.wins}</p>
                    <p className="mt-1 text-[9px] uppercase tracking-wider text-slate-500">зайшло</p>
                  </div>
                  <div className="rounded-2xl bg-black/30 p-3">
                    <p className="font-display text-xl text-emerald-100">{stats.covers}</p>
                    <p className="mt-1 text-[9px] uppercase tracking-wider text-slate-500">перекриття</p>
                  </div>
                  <div className="rounded-2xl bg-black/30 p-3">
                    <p className="font-display text-xl text-emerald-100">{stats.hitRate}%</p>
                    <p className="mt-1 text-[9px] uppercase tracking-wider text-slate-500">точність</p>
                  </div>
                </div>
                {journal.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {journal.slice(0, 5).map((item) => (
                      <div key={item.id} className="flex items-center justify-between rounded-2xl bg-black/25 px-3 py-2 text-[11px]">
                        <span className="text-slate-300">{item.symbol}</span>
                        <span className={item.result === 'win' ? 'text-emerald-300' : 'text-emerald-100/70'}>
                          {item.result === 'win' ? 'Зайшла' : 'Перекриття'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowVipModal(true)}
                  className="btn-gold mt-4 w-full rounded-2xl py-3 text-sm"
                >
                  VIP доступ
                </button>
              </div>
              {effectiveLimited && (
                <div className="rounded-3xl border border-white/10 bg-black/30 p-4 text-xs text-slate-300">
                  <p className="font-semibold text-emerald-100">Доступ до сигналів</p>
                  <p className="mt-1 leading-relaxed">
                    {accessStatus?.status === 'pending_deposit'
                      ? 'Заявка на депозит уже в клубі. Дочекайтесь підтвердження.'
                      : 'Після депозиту адміністратор відкриє повний зал.'}
                  </p>
                  {telegramId != null && onRefreshAccess && (
                    <button
                      type="button"
                      onClick={() => setShowRegistration((v) => !v)}
                      className="mt-3 w-full rounded-xl border border-emerald-300/30 py-2 text-[11px] font-semibold text-emerald-100"
                    >
                      {showRegistration ? 'Сховати' : 'Реєстрація'}
                    </button>
                  )}
                </div>
              )}
              {showRegistration && telegramId != null && onRefreshAccess && (
                <AccessGate
                  access={access ?? accessStatus}
                  telegramId={telegramId}
                  apiError={apiError}
                  onRefresh={onRefreshAccess}
                  embedded
                />
              )}
              <p className="disclaimer px-2 text-center">
                Сигнали є аналітичним прогнозом і не є фінансовою порадою.
              </p>
            </motion.div>
          )}
        </main>
        <nav className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-[430px] border-t border-emerald-300/15 bg-[#02140e]/95 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl">
          <div className="grid grid-cols-3 gap-1">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-2xl py-2.5 text-[11px] font-semibold tracking-wide ${
                    active ? 'bg-emerald-400/15 text-emerald-200' : 'text-slate-500'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
        <SignalModal />
        <VipModal />
      </div>
    </div>
  );
}
