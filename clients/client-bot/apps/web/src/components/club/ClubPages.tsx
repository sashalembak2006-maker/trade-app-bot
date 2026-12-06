import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { Asset } from '../../types';
import type { AccessStatus, UserProfile } from '../../services/api';
import type { TelegramUser } from '../../services/telegram';
import { clubJournalStats, journalForPeriod, type ClubTrade, type JournalPeriod } from '../../services/club-journal';
import { Academy } from './Academy';
import { readAcademyProgress } from '../../services/academy';
import { useAppStore } from '../../store/useAppStore';
import { clubCopy } from '../../i18n/club-copy';
import { LanguageSwitch } from './LanguageSwitch';

const BOT = (import.meta.env.VITE_BOT_USERNAME as string | undefined)?.replace(/^@/, '') || 'damirtrading_bot';
const FOUNDER = (import.meta.env.VITE_FOUNDER_USERNAME as string | undefined)?.replace(/^@/, '') || 'damir';

function MarketIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 19V5M4 19h16" strokeLinecap="round" />
      <path d="M8 15l3.2-3.4 2.4 2.2L19 8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SignalsPage({ journal, assets, onMarket, onAi, onPick }: { journal: ClubTrade[]; assets: Asset[]; onMarket: () => void; onAi: () => void; onPick: (asset: Asset) => void }) {
  const language = useAppStore((state) => state.language);
  const copy = clubCopy(language);
  const [mode, setMode] = useState<'ai' | 'bot' | null>(null);
  const pairs = assets.filter((asset) => asset.isOTC && asset.price != null && asset.price > 0).slice(0, 8);
  const choose = (next: 'ai' | 'bot') => {
    setMode(next);
    if (next === 'ai') window.setTimeout(onAi, 380);
  };
  const cards = [
    { id: 'ai' as const, title: copy.aiChoice, text: copy.aiChoiceText },
    { id: 'bot' as const, title: copy.botChoice, text: copy.botChoiceText },
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">{copy.signalsKicker}</p>
          <h2 className="font-sharp text-[1.8rem] leading-none tracking-[0.06em] text-[#F5F7F6]">{copy.signalsTitle}</h2>
        </div>
        <button type="button" onClick={onMarket} className="grid h-12 w-12 place-items-center border border-[#00E58A]/50 text-[#00E58A] shadow-[0_0_18px_rgba(0,229,138,0.16)]" aria-label={copy.marketAria}>
          <MarketIcon />
        </button>
      </div>
      <div className="grid gap-3">
        {cards.map((card) => {
          const active = mode === card.id;
          return (
            <motion.button
              key={card.id}
              type="button"
              onClick={() => choose(card.id)}
              whileTap={{ scale: 0.985 }}
              animate={{ scale: active ? 1 : 0.995 }}
              className={`relative overflow-hidden border px-4 py-5 text-left ${
                active
                  ? 'border-[#00E58A] bg-[#071910] shadow-[0_0_32px_rgba(0,229,138,0.28)]'
                  : 'border-white/15 bg-[#070d0b]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="signal-lux"
                  className="absolute inset-0 bg-[linear-gradient(115deg,rgba(0,229,138,0.22),transparent_58%)]"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              {active && (
                <motion.span
                  className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#00E58A]/30 to-transparent"
                  animate={{ x: ['-40%', '280%'] }}
                  transition={{ duration: 1.15, repeat: Infinity, ease: 'linear' }}
                />
              )}
              <span className="relative block">
                <span className="flex items-center justify-between">
                  <span className={`font-sharp text-[15px] tracking-[0.08em] ${active ? 'text-[#00E58A]' : 'text-[#F5F7F6]'}`}>{card.title}</span>
                  <span className={`h-2.5 w-2.5 ${active ? 'bg-[#00E58A] shadow-[0_0_12px_#00E58A]' : 'border border-white/20'}`} />
                </span>
                <span className="mt-2 block text-[12px] leading-relaxed text-[#84958F]">{card.text}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
      {mode == null && <p className="text-center text-[11px] tracking-[0.08em] text-[#84958F]">{copy.pickHint}</p>}
      {mode === 'bot' && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          {pairs.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {pairs.map((asset) => (
                <button key={asset.id} type="button" onClick={() => onPick(asset)} className="shrink-0 border border-[#00E58A]/30 bg-[#06140F] px-3 py-2 text-left shadow-[0_0_16px_rgba(0,229,138,0.08)]">
                  <p className="font-sans text-[11px] font-bold tracking-[0.02em] text-[#F5F7F6]">{asset.symbol.replace(' OTC', '')}</p>
                  <p className="mt-1 text-[10px] text-[#00E58A]">{asset.payout > 0 ? `${asset.payout}%` : copy.pairWord}</p>
                  <p className="mt-1 text-[11px] text-[#F5F7F6]">{asset.price?.toLocaleString(language === 'en' ? 'en-GB' : language === 'ru' ? 'ru-RU' : language === 'hi' ? 'hi-IN' : 'uk-UA', { maximumFractionDigits: 5 })}</p>
                </button>
              ))}
            </div>
          )}
          {journal.length === 0 ? (
            <div className="border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">{copy.noTrades}</div>
          ) : (
            journal.map((item) => (
              <div key={item.id} className="border border-white/10 bg-[#06140F] px-4 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#F5F7F6]">{item.symbol}</p>
                  <p className={`text-[11px] ${item.result === 'loss' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
                    {item.result === 'win' ? copy.plus : item.result === 'loss' ? copy.minus : copy.cover}
                  </p>
                </div>
                <p className="mt-1 text-[11px] text-[#84958F]">
                  {item.direction === 'CALL' ? copy.up : copy.down} · {item.timeframe} · {item.entryPrice}
                </p>
              </div>
            ))
          )}
        </motion.div>
      )}
    </div>
  );
}

function JournalBoard({ journal }: { journal: ClubTrade[] }) {
  const copy = clubCopy(useAppStore((state) => state.language));
  const [period, setPeriod] = useState<JournalPeriod>('today');
  const rows = journalForPeriod(journal, period);
  const stats = clubJournalStats(rows);
  const periods: { id: JournalPeriod; label: string }[] = [
    { id: 'today', label: copy.today },
    { id: 'yesterday', label: copy.yesterday },
    { id: 'all', label: copy.all },
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {periods.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPeriod(item.id)}
            className={`border py-2 font-sharp text-[11px] tracking-[0.14em] ${period === item.id ? 'border-[#00E58A] bg-[#00E58A]/10 text-[#00E58A]' : 'border-white/15 text-[#84958F]'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <section className="relative overflow-hidden border border-[#00E58A]/30 bg-[#06140F] px-4 py-5 shadow-[0_0_32px_rgba(0,229,138,0.08)]">
        <p className="text-[10px] tracking-[0.28em] text-[#84958F]">{copy.winrate}</p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="font-sharp text-6xl leading-none tracking-wide text-[#F5F7F6]">{stats.hitRate}<span className="text-2xl text-[#00E58A]">%</span></p>
          <p className="pb-1 text-right text-[11px] leading-relaxed text-[#84958F]">{stats.closed} {copy.closed}<br />{stats.covers} {copy.coversWord}</p>
        </div>
        <div className="mt-4 h-[3px] bg-white/10">
          <div className="h-full bg-[#00E58A]" style={{ width: `${stats.hitRate}%` }} />
        </div>
      </section>
      <div className="grid grid-cols-3 gap-2">
        {[
          [String(stats.wins), copy.plus, 'text-[#00E58A]'],
          [String(stats.losses), copy.minus, 'text-rose-200'],
          [String(stats.covers), copy.cover, 'text-[#F5F7F6]'],
        ].map(([value, label, color]) => (
          <div key={label} className="border border-white/10 bg-[#070d0b] px-2 py-3 text-center">
            <p className={`font-sharp text-2xl leading-none ${color}`}>{value}</p>
            <p className="mt-2 text-[9px] tracking-[0.14em] text-[#84958F]">{label}</p>
          </div>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="border border-dashed border-white/15 px-4 py-8 text-center text-sm text-[#84958F]">
          {copy.noRows}
        </div>
      ) : rows.map((item) => (
        <div key={item.id} className="flex items-center justify-between border border-white/10 bg-[#06140F] px-4 py-3">
          <div>
            <p className="font-sans text-sm font-bold tracking-[0.02em] text-[#F5F7F6]">{item.symbol}</p>
            <p className="mt-1 text-[11px] text-[#84958F]">
              {item.direction === 'CALL' ? copy.up : copy.down} · {item.timeframe}
            </p>
          </div>
          <p className={`font-sharp text-[12px] tracking-[0.12em] ${item.result === 'loss' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
            {item.result === 'win' ? copy.plusCaps : item.result === 'loss' ? copy.minusCaps : copy.coverCaps}
          </p>
        </div>
      ))}
    </div>
  );
}

export function StatsPage({ journal }: { journal: ClubTrade[] }) {
  const copy = clubCopy(useAppStore((state) => state.language));
  return (
    <div className="space-y-3">
      <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">{copy.brand}</p>
      <h2 className="font-sharp text-3xl tracking-[0.08em] text-[#F5F7F6]">{copy.statsPage}</h2>
      <JournalBoard journal={journal} />
    </div>
  );
}

export function AiScreenPage({ assets }: { assets: Asset[] }) {
  const [running, setRunning] = useState(false);
  const [ranAt, setRanAt] = useState<number | null>(null);
  const rows = useMemo(
    () => assets.filter((asset) => asset.price != null && asset.price > 0).slice().sort((a, b) => b.payout - a.payout).slice(0, 12),
    [assets],
  );

  const scan = () => {
    setRunning(true);
    window.setTimeout(() => {
      setRunning(false);
      setRanAt(Date.now());
    }, 700);
  };

  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F5F7F6]">AI Screen</h2>
      <p className="text-xs leading-relaxed text-[#84958F]">
        Скринер показує пари з наявної стрічки. Напрямок угоди тут не вигадується: для нього потрібні біржові свічки.
      </p>
      <button type="button" onClick={scan} disabled={running} className="w-full rounded-2xl bg-[#00E58A] py-3 text-sm font-semibold text-[#04140e] disabled:opacity-60">
        {running ? 'Сканування…' : ranAt ? 'Оновити результати' : 'Запустити сканування'}
      </button>
      {!ranAt && !running && (
        <div className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">
          Сканування ще не запускали.
        </div>
      )}
      {ranAt && rows.length === 0 && (
        <div className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">
          У стрічці немає пар із ціною.
        </div>
      )}
      {ranAt && rows.map((asset) => (
        <div key={asset.id} className="rounded-2xl border border-white/10 bg-[#06140F] px-4 py-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#F5F7F6]">{asset.symbol}</p>
            <p className="text-sm text-[#00E58A]">{asset.price?.toLocaleString('uk-UA', { maximumFractionDigits: 5 })}</p>
          </div>
          <p className="mt-1 text-[11px] text-[#84958F]">
            Виплата {asset.payout}% · зміна {asset.change > 0 ? '+' : ''}{asset.change.toFixed(2)}% · напрямок недоступний
          </p>
        </div>
      ))}
    </div>
  );
}

export function LearnPage() {
  return <Academy />;
}

const MANAGER = (import.meta.env.VITE_FOUNDER_USERNAME as string | undefined)?.replace(/^@/, '') || FOUNDER;

export function BonusPage() {
  const copy = clubCopy(useAppStore((state) => state.language));
  return (
    <div className="space-y-3">
      <p className="font-sharp text-[11px] tracking-[0.28em] text-[#00E58A]">{copy.bonusKicker}</p>
      <h2 className="font-sharp text-[2.4rem] leading-[0.95] tracking-[0.04em] text-[#F5F7F6]">{copy.bonusTitle}</h2>
      <p className="text-[13px] leading-relaxed text-[#84958F]">{copy.bonusLead}</p>
      {copy.bonusSteps.map((step) => (
        <section key={step.index} className="border border-white/10 bg-[#070d0b] px-4 py-3">
          <p className="font-sharp text-[11px] tracking-[0.2em] text-[#00E58A]">{step.index}</p>
          <p className="font-sharp mt-1 text-lg tracking-[0.04em] text-[#F5F7F6]">{step.title}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[#84958F]">{step.text}</p>
        </section>
      ))}
      <div className="border border-white/10 px-4 py-3">
        <p className="text-[10px] tracking-[0.16em] text-[#84958F]">{copy.example}</p>
        <p className="mt-2 border border-white/10 px-3 py-2 text-sm text-[#F5F7F6]">{copy.exampleText}</p>
        <p className="mt-3 text-[12px] leading-relaxed text-[#84958F]">{copy.bonusNote}</p>
      </div>
      <a href={`https://t.me/${MANAGER}`} className="block bg-[#00E58A] py-4 text-center font-sharp text-sm tracking-[0.14em] text-[#04140e]">
        {copy.contact}
      </a>
      <p className="text-center text-[12px] text-[#84958F]">{copy.manager(MANAGER)}</p>
      <section className="border border-white/10 px-4 py-3">
        <p className="font-sharp text-sm tracking-[0.08em] text-[#F5F7F6]">{copy.rules}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-[#84958F]">{copy.rule1}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-[#84958F]">{copy.rule2}</p>
        <p className="mt-2 text-[13px] leading-relaxed text-[#84958F]">{copy.rule3}</p>
      </section>
    </div>
  );
}

export function CommunityPage() {
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F5F7F6]">Спільнота</h2>
      <p className="text-xs leading-relaxed text-[#84958F]">
        Клуб Даміра — приватна кімната сигналів і аналітики. Посилання взяті з конфігурації бота.
      </p>
      <a href={`https://t.me/${BOT}`} className="block rounded-2xl border border-[#00E58A]/30 bg-[#06140F] px-4 py-3 text-sm text-[#F5F7F6]">
        Telegram-бот @{BOT}
      </a>
      <a href={`https://t.me/${FOUNDER}`} className="block rounded-2xl border border-white/10 bg-[#06140F] px-4 py-3 text-sm text-[#F5F7F6]">
        Засновник @{FOUNDER}
      </a>
      <a href={`https://t.me/${BOT}`} className="block rounded-2xl border border-white/10 bg-[#06140F] px-4 py-3 text-sm text-[#F5F7F6]">
        Підтримка @{BOT}
      </a>
    </div>
  );
}

export function ProfilePage({
  liveUser,
  profile,
  access,
  journal,
  onLanguage,
}: {
  liveUser: TelegramUser | null;
  profile: UserProfile | null;
  access: AccessStatus | null;
  journal: ClubTrade[];
  onLanguage: (language: import('../../types').Language) => void;
}) {
  const language = useAppStore((state) => state.language);
  const copy = clubCopy(language);
  const xp = readAcademyProgress();
  const span = xp.nextRankAt ?? Math.max(xp.total, 1);
  return (
    <div className="space-y-3">
      <h2 className="font-sharp text-3xl tracking-[0.08em] text-[#F5F7F6]">{copy.profile}</h2>
      <div className="border border-[#00E58A]/30 bg-[#070d0b] px-4 py-3">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] tracking-[0.18em] text-[#84958F]">{copy.rank}</p>
            <p className="font-sharp text-2xl leading-none text-[#00E58A]">{copy.ranks[xp.rankKey]}</p>
          </div>
          <p className="font-sharp text-2xl leading-none text-[#F5F7F6]">{xp.total} XP</p>
        </div>
        <div className="mt-3 h-[2px] bg-white/10">
          <div className="h-full bg-[#00E58A]" style={{ width: `${Math.min(100, (xp.total / span) * 100)}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-[#84958F]">
          {copy.academyLine(xp.doneCount, xp.lessons, xp.trades)}
        </p>
      </div>
      <div className="rounded-[28px] border border-white/10 bg-[#06140F] p-5">
        <div className="flex items-center gap-3">
          {liveUser?.photoUrl ? (
            <img src={liveUser.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover" />
          ) : (
            <span className="grid h-14 w-14 place-items-center rounded-full border border-[#00E58A]/30 text-lg text-[#00E58A]">
              {(liveUser?.firstName ?? copy.brand.slice(0, 1)).slice(0, 1)}
            </span>
          )}
          <div>
            <p className="text-sm text-[#F5F7F6]">{liveUser ? `${liveUser.firstName}${liveUser.lastName ? ` ${liveUser.lastName}` : ''}` : copy.nameLater}</p>
            <p className="text-[11px] text-[#84958F]">{liveUser?.username ? `@${liveUser.username}` : copy.usernameNone}</p>
            <p className="text-[11px] text-[#84958F]">ID {liveUser?.id ?? profile?.telegramId ?? '—'}</p>
          </div>
        </div>
        <p className="mt-4 text-[11px] text-[#84958F]">{copy.accessStatus}: {access?.status ?? profile?.status ?? '—'}</p>
      </div>
      <JournalBoard journal={journal} />
      <div className="flex items-center justify-between border border-white/10 px-4 py-3">
        <p className="text-sm text-[#F5F7F6]">{copy.language}</p>
        <LanguageSwitch language={language} onChange={onLanguage} />
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-[#84958F]">{copy.noticesHint}</p>
    </div>
  );
}
