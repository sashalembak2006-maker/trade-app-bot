import { useEffect, useState } from 'react';
import { clubJournalStats, readClubJournal, subscribeClubJournal, type ClubTrade } from '../services/club-journal';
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
import { BonusPage, CommunityPage, LearnPage, ProfilePage, SignalsPage, StatsPage } from '../components/club/ClubPages';
import { AiSignalsModule } from '../components/club/AiSignalsModule';
import { useAppStore } from '../store/useAppStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { api } from '../services/api';
import { logger } from '../services/logger';
import { getLiveTelegramUser } from '../services/telegram';
import { clubCopy } from '../i18n/club-copy';
import { LanguageSwitch } from '../components/club/LanguageSwitch';

type AppTab = ClubTab;

function NavIcon({ id }: { id: AppTab }) {
  const common = { viewBox: '0 0 24 24', className: 'h-6 w-6', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 };
  if (id === 'home') {
    return (
      <svg {...common}>
        <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'market') {
    return (
      <svg {...common}>
        <path d="M4 19V10M10 19V5M16 19v-7M20 19V8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'signals') {
    return (
      <svg {...common}>
        <path d="M13 3 5 14h7l-1 7 8-11h-7l1-7z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'stats') {
    return (
      <svg {...common}>
        <path d="M5 19V10M12 19V5M19 19v-7" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'bonus') {
    return (
      <svg {...common}>
        <path d="M12 4v16M8 8.2c0-1.6 1.7-2.7 4-2.7s4 1.1 4 2.7-1.8 2.3-4 2.3-4 .7-4 2.4 1.8 2.8 4 2.8 4-1.2 4-2.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'learn') {
    return (
      <svg {...common}>
        <path d="M3 8.5 12 4l9 4.5-9 4.5L3 8.5z" />
        <path d="M7 11v5.2c1.8 1.6 8.2 1.6 10 0V11" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="9" r="3.2" />
      <path d="M5.5 19.5c.9-3 3.2-4.5 6.5-4.5s5.6 1.5 6.5 4.5" strokeLinecap="round" />
    </svg>
  );
}

interface MainAppProps {
  limited?: boolean;
  access?: AccessStatus | null;
  telegramId?: number;
  apiError?: string;
  onRefreshAccess?: () => Promise<unknown>;
}

export function MainApp({ limited = false, access, telegramId, apiError, onRefreshAccess }: MainAppProps) {
  const { language, setLanguage, setAssets, setMarketStatus, accessStatus, userProfile, assets, marketStatus, setShowVipModal, setSelectedAsset } = useAppStore();
  const copy = clubCopy(language);
  const [showRegistration, setShowRegistration] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [tab, setTab] = useState<AppTab>('home');
  const liveUser = getLiveTelegramUser();
  const [journal, setJournal] = useState<ClubTrade[]>(() => readClubJournal());
  const effectiveLimited = limited || !accessStatus?.hasAppAccess;
  useWebSocket();

  useEffect(() => {
    if (hasSeenWelcome(telegramId)) return;
    setShowWelcome(true);
  }, [telegramId]);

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
    const intervalMs = busy ? 900 : 700;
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
    { id: 'home', label: copy.nav.home },
    { id: 'market', label: copy.nav.market },
    { id: 'bonus', label: copy.nav.bonus },
    { id: 'signals', label: copy.nav.signals },
    { id: 'learn', label: copy.nav.learn },
    { id: 'profile', label: copy.nav.profile },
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
        <main className="px-4 py-4 pb-32">
          {tab === 'home' && (
            <HomeDashboard
              firstName={liveUser?.firstName ?? null}
              assets={assets}
              updatedAt={marketStatus?.lastUpdate ?? null}
              language={language}
              onLanguage={setLanguage}
              onOpen={setTab}
              noticesOpen={noticesOpen}
              onToggleNotices={() => setNoticesOpen((open) => !open)}
              wins={clubJournalStats(journal).wins}
              covers={clubJournalStats(journal).covers}
              total={journal.length}
            />
          )}
          {tab === 'market' && (
            <motion.div key="market" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <p className="mb-3 font-serif text-lg text-emerald-50/90">{copy.market}</p>
              <ActivesSection />
            </motion.div>
          )}
          {tab !== 'home' && tab !== 'market' && tab !== 'profile' && (
            <div className="mb-3 flex justify-end">
              <LanguageSwitch language={language} onChange={setLanguage} />
            </div>
          )}
          {tab === 'signals' && <SignalsPage journal={journal} assets={assets} onMarket={() => setTab('market')} onAi={() => setTab('ai')} onPick={setSelectedAsset} />}
          {tab === 'ai' && <AiSignalsModule assets={assets} onBack={() => setTab('home')} onOpenStats={() => setTab('stats')} />}
          {tab === 'stats' && <StatsPage journal={journal} />}
          {tab === 'learn' && <LearnPage />}
          {tab === 'bonus' && <BonusPage />}
          {tab === 'community' && <CommunityPage />}
          {tab === 'profile' && (
            <motion.div key="profile" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <ProfilePage
                liveUser={liveUser}
                profile={userProfile}
                access={accessStatus}
                journal={journal}
                onLanguage={setLanguage}
              />
              <button type="button" onClick={() => setShowVipModal(true)} className="btn-gold w-full rounded-2xl py-3 text-sm">
                {copy.vip}
              </button>
              {effectiveLimited && (
                <div className="rounded-3xl border border-white/10 bg-black/30 p-4 text-xs text-slate-300">
                  <p className="font-semibold text-emerald-100">{copy.signalAccess}</p>
                  <p className="mt-1 leading-relaxed">
                    {accessStatus?.status === 'pending_deposit' ? copy.pendingDeposit : copy.afterDeposit}
                  </p>
                  {telegramId != null && onRefreshAccess && (
                    <button
                      type="button"
                      onClick={() => setShowRegistration((v) => !v)}
                      className="mt-3 w-full rounded-xl border border-emerald-300/30 py-2 text-[11px] font-semibold text-emerald-100"
                    >
                      {showRegistration ? copy.hide : copy.register}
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
                {copy.disclaimer}
              </p>
            </motion.div>
          )}
        </main>
        <nav className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-[430px] px-3 pb-[max(0.7rem,env(safe-area-inset-bottom))] pt-2">
          <div className="grid grid-cols-6 gap-1 border border-[#00E58A]/30 bg-[#04110c]/95 p-1 shadow-[0_0_28px_rgba(0,229,138,0.12)] backdrop-blur-xl">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex min-h-[62px] flex-col items-center justify-center gap-1 border ${
                    active
                      ? 'border-[#00E58A] bg-[#00E58A]/12 text-[#00E58A]'
                      : 'border-transparent text-[#c9ddd4]'
                  }`}
                >
                  <NavIcon id={item.id} />
                  <span className="font-sharp text-[9px] leading-none tracking-[0.04em]">{item.label}</span>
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
