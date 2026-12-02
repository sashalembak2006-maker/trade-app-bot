import { getAdminTelegramIds } from '../utils/admin-ids.js';

const BOT_TOKEN = process.env.BOT_TOKEN;

export async function notifyAdminsDepositRequest(data: {
  username?: string | null;
  telegramId: string;
  platformAccountId?: string | null;
  amount?: number;
  requestId: string;
}) {
  const adminIds = getAdminTelegramIds();
  if (!BOT_TOKEN || adminIds.length === 0) return;

  const text =
    `🆕 *Новий депозит-запит*\n\n` +
    `👤 @${data.username ?? 'unknown'}\n` +
    `🆔 Telegram ID: \`${data.telegramId}\`\n` +
    `📋 Platform ID: \`${data.platformAccountId ?? '—'}\`\n` +
    `💰 Сума: $${data.amount ?? 0}\n` +
    `📌 Request: \`${data.requestId}\``;

  const keyboard = {
    inline_keyboard: [
      [
        { text: '💰 Підтвердити депозит', callback_data: `approve_basic:${data.requestId}` },
        { text: '⭐ VIP', callback_data: `approve_vip:${data.requestId}` },
      ],
      [{ text: '❌ Reject', callback_data: `reject:${data.requestId}` }],
    ],
  };

  for (const chatId of adminIds) {
    try {
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'Markdown',
          reply_markup: keyboard,
        }),
      });
    } catch { /* ignore */ }
  }
}

const DEPOSIT_OPENED: Record<string, string> = {
  uk: 'Депозит підтверджено. Термінал клубу відкрито.\n\nНатисніть /start, щоб увійти в торгівлю.',
  ru: 'Депозит подтверждён. Терминал клуба открыт.\n\nНажмите /start, чтобы перейти к торговле.',
  en: 'Deposit confirmed. The club terminal is open.\n\nTap /start to enter trading.',
  hi: 'जमा पुष्टि हो गई। क्लब का टर्मिनल खुल गया है।\n\nट्रेडिंग के लिए /start दबाएँ।',
};

export async function notifyDepositOpened(telegramId: string, language: string | null | undefined) {
  if (!BOT_TOKEN || !telegramId) return;
  const text = DEPOSIT_OPENED[language ?? ''] ?? DEPOSIT_OPENED.uk;
  const webAppUrl = process.env.WEBAPP_URL ?? '';
  const reply_markup = webAppUrl.startsWith('https://')
    ? { inline_keyboard: [[{ text: '🤖 Термінал', web_app: { url: webAppUrl } }]] }
    : undefined;
  try {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: telegramId, text, reply_markup }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    /* the user can still open the terminal with /start */
  }
}
