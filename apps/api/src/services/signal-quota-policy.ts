/** Calendar day for the cap resets at midnight Europe/Prague. */
export const QUOTA_TIMEZONE = 'Europe/Prague';
export const DAILY_SIGNAL_LIMIT = 10;

/**
 * Accounts on the daily cap. The Mini App copy stays generic —
 * it must not say the limit applies only to these accounts.
 */
const LIMITED_TELEGRAM_IDS = new Set(['5961113758', '1923484533']);

/**
 * 5961113758 already took 10 signals on this Prague day, before the cap
 * existed in the app. That day starts exhausted. The next day opens at 0.
 * 1923484533 starts at 0 so the limit can be checked by taking 10 signals.
 */
const PRESEEDED_USED: Record<string, { dayKey: string; used: number }> = {
  '5961113758': { dayKey: '2026-12-03', used: DAILY_SIGNAL_LIMIT },
};

export function isDailyLimited(telegramId: string): boolean {
  return LIMITED_TELEGRAM_IDS.has(telegramId);
}

export function pragueDayKey(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: QUOTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function presetUsed(telegramId: string, dayKey: string): number {
  const preset = PRESEEDED_USED[telegramId];
  if (!preset || preset.dayKey !== dayKey) return 0;
  return preset.used;
}

export function managerUrl(): string {
  const raw = process.env.SUPPORT_URL?.trim();
  return raw || 'https://t.me/primetradebot';
}
