import type { Language } from '../types';

const APP_LANGUAGES: readonly Language[] = ['uk', 'ru', 'en'];

export function resolveAppLanguage(code?: string | null): Language | null {
  if (code === 'uk' || code === 'ru' || code === 'en') return code;
  if (code && code.length > 0) return 'en';
  return null;
}

export function nextAppLanguage(current: Language): Language {
  const index = APP_LANGUAGES.indexOf(current);
  return APP_LANGUAGES[(index + 1) % APP_LANGUAGES.length] ?? 'uk';
}

export const LANGUAGE_FLAGS: Record<Language, string> = {
  uk: '🇺🇦',
  ru: '🇷🇺',
  en: '🇬🇧',
};
