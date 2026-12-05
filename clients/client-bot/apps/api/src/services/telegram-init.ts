import { createHmac, timingSafeEqual } from 'node:crypto';

export interface VerifiedTelegramUser {
  id: number;
  first_name?: string;
  username?: string;
}

/** Validates Telegram WebApp initData. Returns null when the signature does not match. */
export function verifyTelegramInitData(initData: string, botToken: string): VerifiedTelegramUser | null {
  if (!initData || !botToken) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const dataCheck = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calc = createHmac('sha256', secret).update(dataCheck).digest('hex');
  const left = Buffer.from(calc);
  const right = Buffer.from(hash);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || Date.now() / 1000 - authDate > 60 * 60 * 48) return null;
  try {
    const user = JSON.parse(params.get('user') ?? 'null') as VerifiedTelegramUser | null;
    if (!user?.id) return null;
    return user;
  } catch {
    return null;
  }
}
