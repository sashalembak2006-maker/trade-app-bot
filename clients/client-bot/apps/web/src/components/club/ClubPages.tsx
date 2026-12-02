import { useMemo, useState } from 'react';
import type { Asset } from '../../types';
import type { AccessStatus, UserProfile } from '../../services/api';
import type { TelegramUser } from '../../services/telegram';
import { clubJournalStats, journalForPeriod, type ClubTrade, type JournalPeriod } from '../../services/club-journal';
import { Academy } from './Academy';
import { readAcademyProgress } from '../../services/academy';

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
  const pairs = assets.filter((asset) => asset.isOTC && asset.price != null && asset.price > 0).slice(0, 8);
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">ЗАЛ</p>
          <h2 className="font-sharp text-[1.8rem] leading-none tracking-[0.06em] text-[#F5F7F6]">СИГНАЛИ</h2>
        </div>
        <button type="button" onClick={onMarket} className="grid h-12 w-12 place-items-center border border-[#00E58A]/50 text-[#00E58A] shadow-[0_0_18px_rgba(0,229,138,0.16)]" aria-label="Ринок">
          <MarketIcon />
        </button>
      </div>
      <button type="button" onClick={onAi} className="w-full border border-[#00E58A]/40 bg-[#070d0b] px-4 py-4 text-left shadow-[0_0_24px_rgba(0,229,138,0.08)]">
        <p className="font-sharp text-lg tracking-[0.08em] text-[#00E58A]">AI ЗІ ЗНІМКА</p>
        <p className="mt-1 text-[12px] leading-relaxed text-[#84958F]">Ціна береться з фото. Далі напрям, сила і час угоди.</p>
      </button>
      <button type="button" onClick={onMarket} className="flex w-full items-center gap-3 border border-white/15 px-4 py-3 text-left">
        <span className="grid h-10 w-10 shrink-0 place-items-center border border-[#00E58A]/40 text-[#00E58A]"><MarketIcon /></span>
        <span>
          <p className="text-sm text-[#F5F7F6]">Ринок</p>
          <p className="mt-1 text-[11px] text-[#84958F]">Відкрити пари і вибрати угоду.</p>
        </span>
      </button>
      {pairs.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {pairs.map((asset) => (
            <button key={asset.id} type="button" onClick={() => onPick(asset)} className="shrink-0 border border-white/10 bg-[#06140F] px-3 py-2 text-left">
              <p className="font-sans text-[11px] font-bold tracking-[0.02em] text-[#F5F7F6]">{asset.symbol.replace(' OTC', '')}</p>
              <p className="mt-1 text-[10px] text-[#84958F]">{asset.payout > 0 ? `${asset.payout}%` : 'Пара'}</p>
            </button>
          ))}
        </div>
      )}
      {journal.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-[#84958F]">
          Позначених угод ще немає.
        </div>
      ) : (
        journal.map((item) => (
          <div key={item.id} className="rounded-2xl border border-white/10 bg-[#06140F] px-4 py-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-[#F5F7F6]">{item.symbol}</p>
              <p className={`text-[11px] ${item.result === 'loss' ? 'text-rose-300' : 'text-[#00E58A]'}`}>{item.result === 'win' ? 'Плюс' : item.result === 'loss' ? 'Мінус' : 'Перекриття'}</p>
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

function JournalBoard({ journal }: { journal: ClubTrade[] }) {
  const [period, setPeriod] = useState<JournalPeriod>('today');
  const rows = journalForPeriod(journal, period);
  const stats = clubJournalStats(rows);
  const periods: { id: JournalPeriod; label: string }[] = [
    { id: 'today', label: 'Сьогодні' },
    { id: 'yesterday', label: 'Вчора' },
    { id: 'all', label: 'Загалом' },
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
        <p className="text-[10px] tracking-[0.28em] text-[#84958F]">ВІНРЕЙТ</p>
        <div className="mt-2 flex items-end justify-between gap-3">
          <p className="font-sharp text-6xl leading-none tracking-wide text-[#F5F7F6]">{stats.hitRate}<span className="text-2xl text-[#00E58A]">%</span></p>
          <p className="pb-1 text-right text-[11px] leading-relaxed text-[#84958F]">{stats.closed} закритих<br />{stats.covers} перекриттів</p>
        </div>
        <div className="mt-4 h-[3px] bg-white/10">
          <div className="h-full bg-[#00E58A]" style={{ width: `${stats.hitRate}%` }} />
        </div>
      </section>
      <div className="grid grid-cols-3 gap-2">
        {[
          [String(stats.wins), 'Плюс', 'text-[#00E58A]'],
          [String(stats.losses), 'Мінус', 'text-rose-200'],
          [String(stats.covers), 'Перекриття', 'text-[#F5F7F6]'],
        ].map(([value, label, color]) => (
          <div key={label} className="border border-white/10 bg-[#070d0b] px-2 py-3 text-center">
            <p className={`font-sharp text-2xl leading-none ${color}`}>{value}</p>
            <p className="mt-2 text-[9px] tracking-[0.14em] text-[#84958F]">{label}</p>
          </div>
        ))}
      </div>
      {rows.length === 0 ? (
        <div className="border border-dashed border-white/15 px-4 py-8 text-center text-sm text-[#84958F]">
          За цей період позначених угод немає.
        </div>
      ) : rows.map((item) => (
        <div key={item.id} className="flex items-center justify-between border border-white/10 bg-[#06140F] px-4 py-3">
          <div>
            <p className="font-sans text-sm font-bold tracking-[0.02em] text-[#F5F7F6]">{item.symbol}</p>
            <p className="mt-1 text-[11px] text-[#84958F]">
              {item.direction === 'CALL' ? 'Вгору' : 'Вниз'} · {item.timeframe}
            </p>
          </div>
          <p className={`font-sharp text-[12px] tracking-[0.12em] ${item.result === 'loss' ? 'text-rose-300' : 'text-[#00E58A]'}`}>
            {item.result === 'win' ? 'ПЛЮС' : item.result === 'loss' ? 'МІНУС' : 'ПЕРЕКРИТТЯ'}
          </p>
        </div>
      ))}
    </div>
  );
}

export function StatsPage({ journal }: { journal: ClubTrade[] }) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">КЛУБ ДАМІРА</p>
      <h2 className="font-sharp text-3xl tracking-[0.08em] text-[#F5F7F6]">СТАТИСТИКА</h2>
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
  const steps = [
    ['01', 'Маєш друга або знайомого?', 'Якщо є людина, яка хоче зайти в Клуб Даміра, ти можеш отримати $25.'],
    ['02', 'Друг пише менеджеру', 'Друг сам пише менеджеру в Telegram і вказує, що він від тебе.'],
    ['03', 'Ти отримуєш бонус', 'Після підтвердження менеджером ти отримуєш $25, а друг заходить у клуб.'],
  ];
  return (
    <div className="space-y-3">
      <p className="font-sharp text-[11px] tracking-[0.28em] text-[#00E58A]">КЛУБ ДАМІРА</p>
      <h2 className="font-sharp text-[2.4rem] leading-[0.95] tracking-[0.04em] text-[#F5F7F6]">25$ ВІД НАС</h2>
      <p className="text-[13px] leading-relaxed text-[#84958F]">Запроси друга в команду клубу — і отримай бонус $25.</p>
      {steps.map(([index, title, text]) => (
        <section key={index} className="border border-white/10 bg-[#070d0b] px-4 py-3">
          <p className="font-sharp text-[11px] tracking-[0.2em] text-[#00E58A]">{index}</p>
          <p className="font-sharp mt-1 text-lg tracking-[0.04em] text-[#F5F7F6]">{title}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[#84958F]">{text}</p>
        </section>
      ))}
      <div className="border border-white/10 px-4 py-3">
        <p className="text-[10px] tracking-[0.16em] text-[#84958F]">ПРИКЛАД ПОВІДОМЛЕННЯ ВІД ДРУГА</p>
        <p className="mt-2 border border-white/10 px-3 py-2 text-sm text-[#F5F7F6]">«Я від Васі, хочу зайти в команду»</p>
        <p className="mt-3 text-[12px] leading-relaxed text-[#84958F]">Бонус $25 нараховується після підтвердження менеджером. Один друг = один бонус. Без підтвердження виплата не здійснюється.</p>
      </div>
      <a href={`https://t.me/${MANAGER}`} className="block bg-[#00E58A] py-4 text-center font-sharp text-sm tracking-[0.14em] text-[#04140e]">
        ЗВʼЯЗАТИСЯ З МЕНЕДЖЕРОМ
      </a>
      <p className="text-center text-[12px] text-[#84958F]">Менеджер Telegram: @{MANAGER}</p>
      <section className="border border-white/10 px-4 py-3">
        <p className="font-sharp text-sm tracking-[0.08em] text-[#F5F7F6]">Правила програми</p>
        <p className="mt-2 text-[13px] leading-relaxed text-[#84958F]">Друг має написати менеджеру самостійно і вказати твоє імʼя або нік.</p>
        <p className="mt-2 text-[13px] leading-relaxed text-[#84958F]">Бонус $25 нараховується лише після підтвердження менеджером та заходу друга в клуб.</p>
        <p className="mt-2 text-[13px] leading-relaxed text-[#84958F]">Програма не гарантує автоматичну виплату. Рішення приймає менеджер після перевірки.</p>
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
  languageLabel,
}: {
  liveUser: TelegramUser | null;
  profile: UserProfile | null;
  access: AccessStatus | null;
  journal: ClubTrade[];
  onLanguage: () => void;
  languageLabel: string;
}) {
  const xp = readAcademyProgress();
  const span = xp.nextRankAt ?? Math.max(xp.total, 1);
  return (
    <div className="space-y-3">
      <h2 className="font-sharp text-3xl tracking-[0.08em] text-[#F5F7F6]">ПРОФІЛЬ</h2>
      <div className="border border-[#00E58A]/30 bg-[#070d0b] px-4 py-3">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] tracking-[0.18em] text-[#84958F]">РАНГ</p>
            <p className="font-sharp text-2xl leading-none text-[#00E58A]">{xp.rank}</p>
          </div>
          <p className="font-sharp text-2xl leading-none text-[#F5F7F6]">{xp.total} XP</p>
        </div>
        <div className="mt-3 h-[2px] bg-white/10">
          <div className="h-full bg-[#00E58A]" style={{ width: `${Math.min(100, (xp.total / span) * 100)}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-[#84958F]">
          Академія {xp.doneCount}/5 · {xp.lessons} XP · угоди {xp.trades} XP
        </p>
      </div>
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
      </div>
      <JournalBoard journal={journal} />
      <button type="button" onClick={onLanguage} className="w-full rounded-2xl border border-white/10 px-4 py-3 text-left text-sm text-[#F5F7F6]">
        Мова: {languageLabel}
      </button>
      <p className="px-1 text-[11px] leading-relaxed text-[#84958F]">
        Сповіщення надходять у Telegram-бот. Окремого каналу сповіщень у застосунку немає.
      </p>
    </div>
  );
}
