import { useEffect, useState } from 'react';
import { readClubJournal, subscribeClubJournal, type ClubTrade } from '../services/club-journal';
import { motion } from 'framer-motion';
import type { AccessStatus } from '../services/api';
import { AccessGate } from './AccessGate';
import { WelcomeSplash, hasSeenWelcome } from '../components/onboarding/WelcomeSplash';
import { GoldBackground } from '../components/layout/GoldBackground';
import { GoldParticles } from '../components/layout/GoldParticles';
import { Header } from '../components/layout/Header';
import { ActivesSection } from '../components/sections/ActivesSection';
import { SignalModal } from '../components/signal/SignalModal';
import { VipModal } from '../components/vip/VipModal';
import { HomeDashboard, type ClubTab } from '../components/club/HomeDashboard';
import { AiScreenPage, AiSignalsPage, CommunityPage, LearnPage, ProfilePage, SignalsPage } from '../components/club/ClubPages';
import { useAppStore } from '../store/useAppStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { api } from '../services/api';
import { logger } from '../services/logger';
import { getLiveTelegramUser } from '../services/telegram';

type AppTab = ClubTab;

interface MainAppProps {
  limited?: boolean;
  access?: AccessStatus | null;
  telegramId?: number;
  apiError?: string;
  onRefreshAccess?: () => Promise<unknown>;
}

export function MainApp({ limited = false, access, telegramId, apiError, onRefreshAccess }: MainAppProps) {
  const { language, setLanguage, setAssets, setMarketStatus, accessStatus, userProfile, assets, marketStatus, setShowVipModal } = useAppStore();
  const [showRegistration, setShowRegistration] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [tab, setTab] = useState<AppTab>('home');
  const liveUser = getLiveTelegramUser();
  const [journal, setJournal] = useState<ClubTrade[]>(() => readClubJournal());
  const effectiveLimited = limited || !accessStatus?.hasAppAccess;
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
    { id: 'home', label: 'Головна' },
    { id: 'market', label: 'Ринок' },
    { id: 'signals', label: 'Сигнали' },
    { id: 'screen', label: 'Screen' },
    { id: 'learn', label: 'Навчання' },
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
        {tab === 'market' && <Header />}
        <main className="px-4 py-4 pb-28">
          {tab === 'home' && (
            <HomeDashboard
              firstName={liveUser?.firstName ?? null}
              assets={assets}
              updatedAt={marketStatus?.lastUpdate ?? null}
              language={language}
              onLanguage={() => setLanguage(language === 'uk' ? 'en' : 'uk')}
              onOpen={setTab}
              noticesOpen={noticesOpen}
              onToggleNotices={() => setNoticesOpen((open) => !open)}
            />
          )}
          {tab === 'market' && (
            <motion.div key="market" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <p className="mb-3 font-serif text-lg text-emerald-50/90">Ринок</p>
              <ActivesSection />
            </motion.div>
          )}
          {tab === 'signals' && <SignalsPage journal={journal} onMarket={() => setTab('market')} />}
          {tab === 'ai' && <AiSignalsPage />}
          {tab === 'screen' && <AiScreenPage assets={assets} />}
          {tab === 'learn' && <LearnPage />}
          {tab === 'community' && <CommunityPage />}
          {tab === 'profile' && (
            <motion.div key="profile" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <ProfilePage
                liveUser={liveUser}
                profile={userProfile}
                access={accessStatus}
                journal={journal}
                onLanguage={() => setLanguage(language === 'uk' ? 'en' : 'uk')}
                languageLabel={language === 'uk' ? 'Українська' : 'English'}
              />
              <button type="button" onClick={() => setShowVipModal(true)} className="btn-gold w-full rounded-2xl py-3 text-sm">
                VIP доступ
              </button>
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
          <div className="grid grid-cols-6 gap-0.5">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-xl py-2 text-[8px] font-semibold leading-tight ${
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
