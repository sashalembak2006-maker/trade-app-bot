import { useMemo, useState } from 'react';
import type { Asset } from '../../types';
import type { AccessStatus, UserProfile } from '../../services/api';
import type { TelegramUser } from '../../services/telegram';
import { clubJournalStats, type ClubTrade } from '../../services/club-journal';
import { LearningSection } from '../sections/LearningSection';
import { IndicatorsSection } from '../sections/IndicatorsSection';
import { NewsSection } from '../sections/NewsSection';
import { CalculatorSection } from '../sections/CalculatorSection';
import { MarketAnalysisSection } from '../sections/MarketAnalysisSection';

const BOT = (import.meta.env.VITE_BOT_USERNAME as string | undefined)?.replace(/^@/, '') || 'damirtrading_bot';
const FOUNDER = (import.meta.env.VITE_FOUNDER_USERNAME as string | undefined)?.replace(/^@/, '') || 'damir';

export function SignalsPage({ journal, onMarket }: { journal: ClubTrade[]; onMarket: () => void }) {
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F5F7F6]">Сигнали</h2>
      <p className="text-xs leading-relaxed text-[#84958F]">
        Новий сигнал відкривається з картки пари на ринку. Тут лишаються угоди, які ти сам позначив.
      </p>
      <button type="button" onClick={onMarket} className="w-full rounded-2xl bg-[#00E58A] py-3 text-sm font-semibold text-[#04140e]">
        Обрати пару
      </button>
      {journal.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">
          Позначених угод ще немає.
        </div>
      ) : (
        journal.map((item) => (
          <div key={item.id} className="rounded-2xl border border-white/10 bg-[#06140F] px-4 py-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-[#F5F7F6]">{item.symbol}</p>
              <p className="text-[11px] text-[#00E58A]">{item.result === 'win' ? 'Зайшла' : 'Перекриття'}</p>
            </div>
            <p className="mt-1 text-[11px] text-[#84958F]">
              {item.direction === 'CALL' ? 'Вгору' : 'Вниз'} · {item.timeframe} · {item.entryPrice}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

export function AiSignalsPage() {
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F5F7F6]">AI Сигнали</h2>
      <p className="text-xs leading-relaxed text-[#84958F]">
        Окремий модуль для ідей з точкою входу, стопом і метою. Стрічка рішень ще не підключена, тому карток тут немає.
      </p>
      <div className="rounded-3xl border border-[#00E58A]/25 bg-[#06140F] px-4 py-8 text-center">
        <p className="text-sm text-[#F5F7F6]">Немає AI-сигналів</p>
        <p className="mt-2 text-[11px] text-[#84958F]">Коли з’явиться джерело рішень, вони стануть у цьому списку зі статусами ACTIVE, WATCH, COMPLETED і CANCELLED.</p>
      </div>
    </div>
  );
}

export function StatsPage({ journal }: { journal: ClubTrade[] }) {
  const stats = clubJournalStats(journal);
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F5F7F6]">Статистика</h2>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-[#06140F] p-3">
          <p className="text-xl text-[#F5F7F6]">{stats.wins}</p>
          <p className="text-[10px] text-[#84958F]">зайшло</p>
        </div>
        <div className="rounded-2xl bg-[#06140F] p-3">
          <p className="text-xl text-[#F5F7F6]">{stats.covers}</p>
          <p className="text-[10px] text-[#84958F]">перекриття</p>
        </div>
        <div className="rounded-2xl bg-[#06140F] p-3">
          <p className="text-xl text-[#F5F7F6]">{journal.length}</p>
          <p className="text-[10px] text-[#84958F]">усього</p>
        </div>
      </div>
      {journal.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">
          Позначених угод ще немає.
        </div>
      ) : (
        journal.map((item) => (
          <div key={item.id} className="rounded-2xl border border-white/10 bg-[#06140F] px-4 py-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-[#F5F7F6]">{item.symbol}</p>
              <p className="text-[11px] text-[#00E58A]">{item.result === 'win' ? 'Зайшла' : 'Перекриття'}</p>
            </div>
            <p className="mt-1 text-[11px] text-[#84958F]">
              {item.direction === 'CALL' ? 'Вгору' : 'Вниз'} · {item.timeframe}
            </p>
          </div>
        ))
      )}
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
  const [extra, setExtra] = useState<'learn' | 'indicators' | 'news' | 'calc' | 'analysis'>('learn');
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F5F7F6]">Навчання</h2>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {([
          ['learn', 'Уроки'],
          ['indicators', 'Індикатори'],
          ['news', 'Новини'],
          ['calc', 'Калькулятор'],
          ['analysis', 'Аналіз'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setExtra(id)}
            className={`rounded-full px-3 py-1.5 text-[11px] ${extra === id ? 'bg-[#00E58A]/15 text-[#00E58A]' : 'text-[#84958F]'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {extra === 'learn' && <LearningSection />}
      {extra === 'indicators' && <IndicatorsSection />}
      {extra === 'news' && <NewsSection />}
      {extra === 'calc' && <CalculatorSection />}
      {extra === 'analysis' && <MarketAnalysisSection />}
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
  languageLabel,
}: {
  liveUser: TelegramUser | null;
  profile: UserProfile | null;
  access: AccessStatus | null;
  journal: ClubTrade[];
  onLanguage: () => void;
  languageLabel: string;
}) {
  const stats = clubJournalStats(journal);
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F5F7F6]">Профіль</h2>
      <div className="rounded-[28px] border border-white/10 bg-[#06140F] p-5">
        <div className="flex items-center gap-3">
          {liveUser?.photoUrl ? (
            <img src={liveUser.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover" />
          ) : (
            <span className="grid h-14 w-14 place-items-center rounded-full border border-[#00E58A]/30 text-lg text-[#00E58A]">
              {(liveUser?.firstName ?? 'К').slice(0, 1)}
            </span>
          )}
          <div>
            <p className="text-sm text-[#F5F7F6]">{liveUser ? `${liveUser.firstName}${liveUser.lastName ? ` ${liveUser.lastName}` : ''}` : 'Ім’я зʼявиться в Telegram'}</p>
            <p className="text-[11px] text-[#84958F]">{liveUser?.username ? `@${liveUser.username}` : 'username недоступний'}</p>
            <p className="text-[11px] text-[#84958F]">ID {liveUser?.id ?? profile?.telegramId ?? '—'}</p>
          </div>
        </div>
        <p className="mt-4 text-[11px] text-[#84958F]">Статус доступу: {access?.status ?? profile?.status ?? '—'}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-black/30 p-3">
            <p className="text-lg text-[#F5F7F6]">{stats.wins}</p>
            <p className="text-[9px] uppercase tracking-wider text-[#84958F]">зайшло</p>
          </div>
          <div className="rounded-2xl bg-black/30 p-3">
            <p className="text-lg text-[#F5F7F6]">{stats.covers}</p>
            <p className="text-[9px] uppercase tracking-wider text-[#84958F]">перекриття</p>
          </div>
          <div className="rounded-2xl bg-black/30 p-3">
            <p className="text-lg text-[#F5F7F6]">{journal.length}</p>
            <p className="text-[9px] uppercase tracking-wider text-[#84958F]">позначки</p>
          </div>
        </div>
      </div>
      <button type="button" onClick={onLanguage} className="w-full rounded-2xl border border-white/10 px-4 py-3 text-left text-sm text-[#F5F7F6]">
        Мова: {languageLabel}
      </button>
      <p className="px-1 text-[11px] leading-relaxed text-[#84958F]">
        Сповіщення надходять у Telegram-бот. Окремого каналу сповіщень у застосунку немає.
      </p>
    </div>
  );
}
