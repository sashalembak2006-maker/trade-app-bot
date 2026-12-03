/** Daily cap for two accounts. The window copy stays generic. */

export const DAILY_SIGNAL_LIMIT = 10;
export const QUOTA_TIMEZONE = 'Europe/Prague';
export const MANAGER_URL = 'https://t.me/damir_traiders';

const LIMITED_IDS = new Set(['5961113758', '1923484533']);

/** 5961113758 already used today's 10 before the cap existed. */
const PRESEEDED: Record<string, { dayKey: string; used: number }> = {
  '5961113758': { dayKey: '2026-12-03', used: DAILY_SIGNAL_LIMIT },
};

const STORAGE_PREFIX = 'pt-daily-signal:';

export function isDailyLimitedId(telegramId: string): boolean {
  return LIMITED_IDS.has(telegramId);
}

export function pragueDayKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: QUOTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

export function presetUsed(telegramId: string, dayKey: string): number {
  const preset = PRESEEDED[telegramId];
  if (!preset || preset.dayKey !== dayKey) return 0;
  return preset.used;
}

export function reserveSlot(
  telegramId: string,
  dayKey: string,
  storedUsed: number | null,
): { allowed: boolean; used: number } {
  if (!isDailyLimitedId(telegramId)) return { allowed: true, used: 0 };
  const used = Math.max(presetUsed(telegramId, dayKey), storedUsed ?? 0);
  if (used >= DAILY_SIGNAL_LIMIT) return { allowed: false, used };
  return { allowed: true, used: used + 1 };
}

export function serverQuotaBlocks(quota: {
  limited?: boolean;
  allowed?: boolean;
  blocked?: boolean;
  remaining?: number | null;
} | null): boolean {
  if (!quota || quota.limited !== true) return false;
  return quota.blocked === true || quota.allowed === false || quota.remaining === 0;
}

export function readTelegramId(fallback = ''): string {
  const fromApp = window.Telegram?.WebApp?.initDataUnsafe?.user?.id;
  if (fromApp != null) return String(fromApp);
  return fallback;
}

export function takeLocalSlot(telegramId: string, now = new Date()): { allowed: boolean; used: number } {
  const dayKey = pragueDayKey(now);
  const key = `${STORAGE_PREFIX}${telegramId}:${dayKey}`;
  let stored: number | null = null;
  try {
    const raw = localStorage.getItem(key);
    if (raw != null && raw !== '') {
      const parsed = Number(raw);
      stored = Number.isFinite(parsed) ? parsed : null;
    }
  } catch {
    stored = null;
  }
  const slot = reserveSlot(telegramId, dayKey, stored);
  if (slot.allowed && isDailyLimitedId(telegramId)) {
    try {
      localStorage.setItem(key, String(slot.used));
    } catch {
      /* the in-memory decision still blocks the next click in this session */
    }
  }
  return slot;
}
