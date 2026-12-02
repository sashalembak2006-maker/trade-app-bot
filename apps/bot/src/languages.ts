export const LANGS = ['uk', 'ru', 'en', 'pl', 'de', 'es', 'pt', 'tr', 'fr', 'it'] as const;

export type Lang = (typeof LANGS)[number];

export const LANG_BUTTONS: { code: Lang; label: string }[] = [
  { code: 'uk', label: '🇺🇦 Українська' },
  { code: 'ru', label: '🇷🇺 Русский' },
  { code: 'en', label: '🇬🇧 English' },
  { code: 'pl', label: '🇵🇱 Polski' },
  { code: 'de', label: '🇩🇪 Deutsch' },
  { code: 'es', label: '🇪🇸 Español' },
  { code: 'pt', label: '🇧🇷 Português' },
  { code: 'tr', label: '🇹🇷 Türkçe' },
  { code: 'fr', label: '🇫🇷 Français' },
  { code: 'it', label: '🇮🇹 Italiano' },
];

export function isLang(value: string | undefined | null): value is Lang {
  return Boolean(value && (LANGS as readonly string[]).includes(value));
}

/** Telegram language_code before the user picks a language in the bot. */
export function langFromTelegram(code?: string | null): Lang {
  const base = (code ?? '').toLowerCase().split('-')[0];
  if (base === 'ua') return 'uk';
  if (isLang(base)) return base;
  return 'uk';
}

export function withLang(webAppUrl: string, lang: Lang): string {
  try {
    const url = new URL(webAppUrl);
    url.searchParams.set('lang', lang);
    return url.toString();
  } catch {
    const join = webAppUrl.includes('?') ? '&' : '?';
    return `${webAppUrl}${join}lang=${encodeURIComponent(lang)}`;
  }
}

/** Telegram counts UTF-16 code units. Ellipsis is a single unit. */
export function clip(text: string, max: number): string {
  const value = text.replace(/\s+$/u, '');
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(0, max - 1)).replace(/\s+$/u, '')}…`;
}
