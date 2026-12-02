import { motion } from 'framer-motion';
import type { Asset } from '../../types';
import { ukrainianVocative } from '../../utils/vocative';

export type ClubTab = 'home' | 'market' | 'signals' | 'ai' | 'stats' | 'learn' | 'community' | 'profile' | 'bonus';

function TraderScene() {
  return (
    <svg viewBox="0 0 220 180" className="h-full w-full" aria-hidden>
      <defs>
        <radialGradient id="glow" cx="70%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#00E58A" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#00E58A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="150" cy="96" rx="70" ry="46" fill="url(#glow)" />
      <rect x="92" y="38" width="70" height="46" rx="4" fill="#04140e" stroke="#00E58A" strokeOpacity="0.7" />
      <rect x="148" y="48" width="52" height="36" rx="4" fill="#04140e" stroke="#00E58A" strokeOpacity="0.45" />
      <polyline points="100,72 112,58 124,66 136,48 154,54" fill="none" stroke="#00E58A" strokeWidth="2" />
      <polyline points="156,74 168,64 180,70 192,56" fill="none" stroke="#00B978" strokeWidth="1.6" />
      <path d="M118 150c8-28 18-42 32-46 10-3 16 6 22 18 8 16 18 22 28 20-6 16-22 28-48 30-20 2-34-6-34-22z" fill="#071910" />
      <circle cx="132" cy="78" r="16" fill="#0c2418" stroke="#00E58A" strokeOpacity="0.35" />
      <path d="M112 92c6 10 14 16 28 16h18c-2 14-14 24-32 24-16 0-26-8-28-20 4-8 8-14 14-20z" fill="#0a1c14" />
      <path d="M108 86c10 2 22 2 32-4" fill="none" stroke="#00E58A" strokeOpacity="0.5" />
    </svg>
  );
}

function MenuIcon({ kind }: { kind: ClubTab }) {
  const common = 'h-4 w-4';
  if (kind === 'market') {
    return (
      <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M4 19V9M10 19V5M16 19v-7M22 19V8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'signals') {
    return (
      <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M13 3L5 14h7l-1 7 8-11h-7l1-7z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'ai') {
    return (
      <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="12" cy="12" r="3" />
        <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'stats') {
    return (
      <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M5 19V10M12 19V5M19 19v-7" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'bonus') {
    return (
      <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M12 3v18M7 8.5c0-1.8 2-3 5-3s5 1.2 5 3-2 2.5-5 2.5-5 .8-5 2.6 2.2 3.4 5 3.4 5-1.4 5-3.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'learn') {
    return (
      <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M3 8l9-4 9 4-9 4-9-4z" />
        <path d="M7 10.5V16c2 2 8 2 10 0v-5.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={common} fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="9" cy="9" r="3" />
      <circle cx="16" cy="10" r="2.2" />
      <path d="M3.5 18c.8-2.4 2.8-3.5 5.5-3.5s4.7 1.1 5.5 3.5M14 14.6c1.4-.4 2.8-.2 4 .8.8.7 1.4 1.6 1.7 2.6" strokeLinecap="round" />
    </svg>
  );
}

const QUICK: { id: ClubTab; title: string; text: string; glow?: boolean }[] = [
  { id: 'market', title: 'Ринок', text: 'Котирування та активи' },
  { id: 'signals', title: 'Сигнали', text: 'Торгові можливості' },
  { id: 'ai', title: 'AI Сигнали', text: 'Аналіз ринку з AI', glow: true },
  { id: 'stats', title: 'Статистика', text: 'Зайшло і перекриття' },
  { id: 'learn', title: 'Академія', text: 'Уроки по черзі, з XP' },
  { id: 'bonus', title: '25$ від нас', text: 'Бонус за друга в клуб', glow: true },
];

function findQuote(assets: Asset[], needles: string[]): Asset | undefined {
  return assets.find((asset) => {
    const symbol = asset.symbol.toUpperCase();
    return needles.some((needle) => symbol === needle || symbol.startsWith(`${needle} `) || symbol.startsWith(`${needle}/`));
  });
}

function formatQuote(price: number): string {
  return price.toLocaleString('uk-UA', { maximumFractionDigits: price >= 100 ? 2 : 5 });
}

export function HomeDashboard({
  firstName,
  assets,
  updatedAt,
  language,
  onLanguage,
  onOpen,
  noticesOpen,
  onToggleNotices,
  wins,
  covers,
  total,
}: {
  firstName: string | null;
  assets: Asset[];
  updatedAt: number | null;
  language: 'uk' | 'en';
  onLanguage: () => void;
  onOpen: (tab: ClubTab) => void;
  noticesOpen: boolean;
  onToggleNotices: () => void;
  wins: number;
  covers: number;
  total: number;
}) {
  const name = firstName ? ukrainianVocative(firstName) : '';
  const quotes = [
    { label: 'BTC/USD', asset: findQuote(assets, ['BTC/USDT', 'BTC/USD']) },
    { label: 'ETH/USD', asset: findQuote(assets, ['ETH/USDT', 'ETH/USD']) },
    { label: 'XAU/USD', asset: findQuote(assets, ['XAU/USD', 'GOLD']) },
  ];
  const anyQuote = quotes.some((item) => item.asset?.price != null);
  const updated = updatedAt
    ? new Date(updatedAt).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Prague', hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-2xl border border-[#00E58A]/40 bg-[#08251A] font-display text-sm text-[#00E58A]">D</span>
          <div>
            <p className="font-display text-[13px] tracking-[0.16em] text-[#F5F7F6]">КЛУБ ДАМІРА</p>
            <p className="text-[10px] text-[#84958F]">Трейдинг • Аналітика • Розвиток</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onToggleNotices} className="grid h-9 w-9 place-items-center rounded-full border border-[#00E58A]/30 text-[#00E58A]" aria-label="Сповіщення">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M6 9a6 6 0 1 1 12 0c0 7 2 7 2 9H4c0-2 2-2 2-9" strokeLinejoin="round" />
              <path d="M10 20a2 2 0 0 0 4 0" strokeLinecap="round" />
            </svg>
          </button>
          <button type="button" onClick={onLanguage} className="rounded-full border border-[#00E58A]/30 px-2.5 py-1.5 text-[11px] text-[#F5F7F6]">
            {language === 'uk' ? '🇺🇦' : '🇬🇧'}
          </button>
        </div>
      </header>

      {noticesOpen && (
        <div className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-xs text-[#84958F]">
          Нових сповіщень немає.
        </div>
      )}

      <section className="relative overflow-hidden border border-[#00E58A]/25 bg-[#06140F] p-4">
        <motion.div
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#00E58A]/10 to-transparent"
          animate={{ x: ['-40%', '280%'] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', repeatDelay: 1.4 }}
        />
        <div className="relative z-10 max-w-[62%]">
          <p className="text-[10px] tracking-[0.22em] text-[#00E58A]">КЛУБ ДАМІРА</p>
          <h2 className="font-sharp mt-1 text-[1.7rem] leading-none tracking-[0.04em] text-[#F5F7F6]">
            {name ? `Вітаю, ${name}` : 'Вітаю'}
          </h2>
          <p className="mt-3 text-[12px] leading-relaxed text-[#84958F]">
            Зал для своїх угод. Ціна сигналу береться зі знімка, академія відкриває наступний урок лише після попереднього.
          </p>
        </div>
        <div className="pointer-events-none absolute -right-2 top-0 h-full w-[52%]">
          <TraderScene />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2">
        {QUICK.map((item, index) => (
          <motion.button
            key={item.id}
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.04 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onOpen(item.id)}
            className={`rounded-2xl border bg-[#06140F] px-3 py-3 text-left ${
              item.glow ? 'border-[#00E58A]/50 shadow-[0_0_18px_rgba(0,229,138,0.12)]' : 'border-white/10'
            }`}
          >
            <div className="flex items-center justify-between text-[#00E58A]">
              <MenuIcon kind={item.id} />
              <span className="text-[#84958F]">›</span>
            </div>
            <p className="font-sharp mt-2 text-[15px] tracking-[0.04em] text-[#F5F7F6]">{item.title}</p>
            <p className="mt-0.5 text-[11px] text-[#84958F]">{item.text}</p>
          </motion.button>
        ))}
      </div>

      <button type="button" onClick={() => onOpen('ai')} className="flex w-full items-center justify-between rounded-[24px] border border-[#00E58A]/35 bg-[#06140F] p-4 text-left">
        <div>
          <p className="text-sm font-semibold text-[#F5F7F6]">AI СИГНАЛИ</p>
          <p className="mt-1 text-[11px] text-[#84958F]">Фото графіка, ціна зі знімка, напрям угоди.</p>
          <span className="mt-3 inline-flex rounded-full bg-[#00E58A] px-3 py-1.5 text-[11px] font-semibold text-[#04140e]">Переглянути сигнали →</span>
        </div>
      </button>

      <button type="button" onClick={() => onOpen('stats')} className="w-full rounded-[24px] border border-white/10 bg-[#06140F] p-4 text-left">
        <p className="text-sm font-semibold text-[#F5F7F6]">Статистика</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-black/30 py-3">
            <p className="text-lg text-[#F5F7F6]">{wins}</p>
            <p className="text-[10px] text-[#84958F]">зайшло</p>
          </div>
          <div className="rounded-2xl bg-black/30 py-3">
            <p className="text-lg text-[#F5F7F6]">{covers}</p>
            <p className="text-[10px] text-[#84958F]">перекриття</p>
          </div>
          <div className="rounded-2xl bg-black/30 py-3">
            <p className="text-lg text-[#F5F7F6]">{total}</p>
            <p className="text-[10px] text-[#84958F]">усього</p>
          </div>
        </div>
      </button>

      <section className="rounded-[24px] border border-white/10 bg-[#06140F] p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-[#F5F7F6]">Ринкова ситуація</p>
          <p className="text-[10px] text-[#84958F]">{updated ? `Оновлено: ${updated}` : 'Час оновлення недоступний'}</p>
        </div>
        {anyQuote ? (
          <div className="grid grid-cols-3 gap-2">
            {quotes.map((item) => {
              const price = item.asset?.price;
              const change = item.asset?.change;
              const up = (change ?? 0) >= 0;
              return (
                <div key={item.label} className="rounded-2xl bg-black/30 p-2.5">
                  <p className="text-[10px] text-[#84958F]">{item.label}</p>
                  {price != null ? (
                    <>
                      <p className="mt-1 text-[12px] font-semibold text-[#F5F7F6]">{formatQuote(price)}</p>
                      <p className={`mt-1 text-[10px] ${up ? 'text-[#00E58A]' : 'text-rose-300'}`}>
                        {change == null ? '—' : `${up ? '+' : ''}${change.toFixed(2)}%`}
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 text-[10px] leading-snug text-[#84958F]">Немає котирування</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-[#84958F]">
            Актуальних котирувань BTC, ETH і золота зараз немає.
          </p>
        )}
      </section>

      <div className="overflow-hidden rounded-[24px] border border-[#00E58A]/25 bg-gradient-to-r from-[#06140F] to-[#08251A] px-4 py-5">
        <p className="font-display text-lg tracking-[0.14em] text-[#F5F7F6]">КЛУБ ДАМІРА</p>
        <p className="mt-1 text-[11px] text-[#84958F]">Трейдинг • Аналітика • Розвиток</p>
      </div>
    </div>
  );
}
