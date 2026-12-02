import 'dotenv/config';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { Bot, InlineKeyboard, InputFile, type Context } from 'grammy';
import { syncUser, setUserLanguage, claimDeposit, type SyncedUser } from './api.js';
import { isAdmin, registerAdminHandlers } from './admin.js';
import { copy } from './copy.js';
import {
  channelLink,
  DEFAULT_REQUIRED_CHANNEL_ID,
  DEFAULT_REQUIRED_CHANNEL_URL,
  parseRequiredChannels,
  shouldApproveJoin,
} from './channels.js';
import {
  LANGS,
  LANG_BUTTONS,
  clip,
  isLang,
  langFromTelegram,
  withLang,
  type Lang,
} from './languages.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const token = process.env.BOT_TOKEN;
const botDisplayName = process.env.BOT_DISPLAY_NAME ?? 'PRIME TRADE BOT';
const webAppUrl = process.env.WEBAPP_URL ?? 'https://prime-trade-production.up.railway.app';
const pocketUrl = process.env.POCKET_REFERRAL_URL ?? 'https://pocketoption.com';
const depositUrl = process.env.DEPOSIT_URL ?? pocketUrl;
const supportUrl = process.env.SUPPORT_URL ?? 'https://t.me/primetradebot';
const reviewsUrl = process.env.REVIEWS_URL ?? 'https://t.me/primetradebot';
const welcomeImageUrl = process.env.WELCOME_IMAGE_URL ?? '';
const welcomeLocalPath = join(__dirname, '..', 'assets', 'welcome.png');
const minDeposit = process.env.MIN_DEPOSIT_AMOUNT ?? '100';
const channels = parseRequiredChannels(
  process.env.REQUIRED_CHANNEL_ID || DEFAULT_REQUIRED_CHANNEL_ID,
  process.env.REQUIRED_CHANNEL_URL || DEFAULT_REQUIRED_CHANNEL_URL,
);
const verifiableChannels = channels.filter((channel) => channel.id);
const approveJoinRequests = !['false', '0', 'no'].includes(
  (process.env.APPROVE_JOIN_REQUESTS ?? 'true').trim().toLowerCase(),
);
const adminIds = (process.env.TELEGRAM_ADMIN_IDS ?? process.env.ADMIN_TELEGRAM_IDS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

if (!token) {
  console.error('BOT_TOKEN is required');
  process.exit(1);
}

function logBot(level: 'info' | 'warn' | 'error', msg: string, meta?: unknown) {
  const ts = new Date().toISOString();
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  if (meta !== undefined) fn(`[${ts}] [BOT:${level.toUpperCase()}] ${msg}`, meta);
  else fn(`[${ts}] [BOT:${level.toUpperCase()}] ${msg}`);
}

const bot = new Bot(token);
const chosenLang = new Map<number, Lang>();

type Outbox = {
  photo: (caption: string, markup?: InlineKeyboard) => Promise<void>;
  text: (message: string, markup?: InlineKeyboard) => Promise<void>;
  dropPrevious?: () => Promise<void>;
};

function hasAppAccess(user: { status: string; hasAppAccess?: boolean }): boolean {
  return user.status === 'deposited' || user.status === 'vip' || (user.hasAppAccess ?? false);
}

function hasLimitedAccess(user: {
  isBanned: boolean;
  isInvited?: boolean;
  status: string;
  hasAppAccess?: boolean;
}): boolean {
  if (user.isBanned) return false;
  return Boolean(user.isInvited) || hasAppAccess(user);
}

function languageKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  LANG_BUTTONS.forEach((item, index) => {
    kb.text(item.label, `lang:${item.code}`);
    if (index % 2 === 1) kb.row();
  });
  return kb;
}

function subscribeKeyboard(lang: Lang): InlineKeyboard {
  const kb = new InlineKeyboard();
  const links = channels
    .map((channel) => ({ channel, url: channelLink(channel) }))
    .filter((item) => item.url);
  links.forEach((item, index) => {
    const label = links.length > 1 ? `${copy[lang].btnSubscribe} ${index + 1}` : copy[lang].btnSubscribe;
    kb.url(label, item.url).row();
  });
  kb.text(copy[lang].btnCheck, 'menu:check_sub');
  return kb;
}

function mainKeyboard(lang: Lang, showWebApp: boolean): InlineKeyboard {
  const text = copy[lang];
  const kb = new InlineKeyboard()
    .text(text.btnInstruction, 'menu:instruction')
    .url(text.btnReviews, reviewsUrl)
    .row()
    .url(text.btnSupport, supportUrl)
    .text(text.btnLanguage, 'menu:language')
    .row();
  if (showWebApp) kb.webApp(text.btnSignal, withLang(webAppUrl, lang));
  return kb;
}

function instructionKeyboard(lang: Lang): InlineKeyboard {
  return new InlineKeyboard().url(copy[lang].btnRegister, pocketUrl).row().url(copy[lang].btnDeposit, depositUrl);
}

async function sendPhoto(chatId: number, caption: string, reply_markup?: InlineKeyboard) {
  const text = clip(caption, 1024);
  const extra = { caption: text, reply_markup };
  try {
    if (welcomeImageUrl) {
      await bot.api.sendPhoto(chatId, welcomeImageUrl, extra);
      return;
    }
    if (existsSync(welcomeLocalPath)) {
      await bot.api.sendPhoto(chatId, new InputFile(welcomeLocalPath), extra);
      return;
    }
  } catch (e) {
    logBot('warn', 'sendPhoto failed, falling back to text', e instanceof Error ? e.message : e);
  }
  await bot.api.sendMessage(chatId, text, { reply_markup });
}

async function replyPhoto(ctx: Context, caption: string, reply_markup?: InlineKeyboard) {
  const text = clip(caption, 1024);
  const extra = { caption: text, reply_markup };
  try {
    if (welcomeImageUrl) {
      await ctx.replyWithPhoto(welcomeImageUrl, extra);
      return;
    }
    if (existsSync(welcomeLocalPath)) {
      await ctx.replyWithPhoto(new InputFile(welcomeLocalPath), extra);
      return;
    }
  } catch (e) {
    logBot('warn', 'replyPhoto failed, falling back to text', e instanceof Error ? e.message : e);
  }
  await ctx.reply(text, { reply_markup });
}

function fromCtx(ctx: Context, replace: boolean): Outbox {
  return {
    photo: (caption, markup) => replyPhoto(ctx, caption, markup),
    text: async (message, markup) => {
      await ctx.reply(message, markup ? { reply_markup: markup } : undefined);
    },
    dropPrevious: replace
      ? async () => {
          await ctx.deleteMessage().catch(() => undefined);
        }
      : undefined,
  };
}

function fromChat(chatId: number): Outbox {
  return {
    photo: (caption, markup) => sendPhoto(chatId, caption, markup),
    text: async (message, markup) => {
      await bot.api.sendMessage(chatId, message, markup ? { reply_markup: markup } : undefined);
    },
  };
}

function hintLang(languageCode: string | undefined, userId: number): Lang {
  return chosenLang.get(userId) ?? langFromTelegram(languageCode);
}

function pickedLang(user: SyncedUser | null, userId: number, prefer?: Lang): Lang | null {
  if (prefer) {
    chosenLang.set(userId, prefer);
    return prefer;
  }
  if (user?.language && isLang(user.language)) {
    chosenLang.set(userId, user.language);
    return user.language;
  }
  return chosenLang.get(userId) ?? null;
}

async function isChannelMember(userId: number): Promise<boolean> {
  if (verifiableChannels.length === 0) return true;
  for (const channel of verifiableChannels) {
    try {
      const member = await bot.api.getChatMember(channel.id, userId);
      const ok = ['creator', 'administrator', 'member', 'restricted'].includes(member.status);
      if (!ok) return false;
    } catch (e) {
      logBot('warn', 'Channel membership check failed', {
        channel: channel.id,
        userId,
        error: e instanceof Error ? e.message : e,
      });
      return false;
    }
  }
  return true;
}

async function routeUser(
  out: Outbox,
  from: { id: number; first_name: string; last_name?: string; username?: string; language_code?: string },
  options?: { prefer?: Lang; justApproved?: boolean },
) {
  const hint = hintLang(from.language_code, from.id);
  const isBotAdmin = isAdmin(String(from.id), adminIds);
  const user = await syncUser(from.id, from);
  const lang = pickedLang(user, from.id, options?.prefer) ?? hint;

  if (!user) {
    if (!isBotAdmin) {
      await out.text(copy[hint].serviceDown);
      return;
    }
    await out.dropPrevious?.();
    await out.photo(copy[hint].welcome(botDisplayName), mainKeyboard(hint, true));
    return;
  }

  if (user.isBanned) {
    await out.dropPrevious?.();
    await out.text(copy[lang].banned);
    return;
  }

  const membershipKnown = options?.justApproved && verifiableChannels.length <= 1
    ? true
    : await isChannelMember(from.id);
  if (verifiableChannels.length > 0 && !membershipKnown) {
    await out.dropPrevious?.();
    await out.photo(copy[lang].subscribe(botDisplayName), subscribeKeyboard(lang));
    return;
  }

  const chosen = pickedLang(user, from.id, options?.prefer);
  if (!chosen) {
    await out.dropPrevious?.();
    const body = copy[hint].language(botDisplayName);
    const caption = options?.justApproved ? `${copy[hint].approved}\n\n${body}` : body;
    await out.photo(caption, languageKeyboard());
    return;
  }

  const showWebApp = isBotAdmin || hasLimitedAccess(user);
  const body = showWebApp ? copy[chosen].welcome(botDisplayName) : copy[chosen].accessClosed;
  const caption = options?.justApproved ? `${copy[chosen].approved}\n\n${body}` : body;
  await out.dropPrevious?.();
  await out.photo(caption, mainKeyboard(chosen, showWebApp));
}

async function publishProfile() {
  const fallbackAbout = clip(copy.uk.about(botDisplayName), 512);
  const fallbackShort = clip(copy.uk.short(botDisplayName), 120);
  await bot.api.setMyDescription(fallbackAbout);
  await bot.api.setMyShortDescription(fallbackShort);
  for (const lang of LANGS) {
    await bot.api.setMyDescription(clip(copy[lang].about(botDisplayName), 512), { language_code: lang });
    await bot.api.setMyShortDescription(clip(copy[lang].short(botDisplayName), 120), { language_code: lang });
  }
}

bot.command('start', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  try {
    await routeUser(fromCtx(ctx, false), from);
  } catch (e) {
    logBot('error', 'handleStart failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    const hint = langFromTelegram(from.language_code);
    await ctx.reply(copy[hint].serviceDown).catch(() => undefined);
  }
});

bot.on('chat_join_request', async (ctx) => {
  const request = ctx.chatJoinRequest;
  const chat = { id: request.chat.id, username: request.chat.username };
  if (!shouldApproveJoin(chat, channels, approveJoinRequests)) {
    logBot('info', 'Join request ignored', chat);
    return;
  }

  try {
    await ctx.api.approveChatJoinRequest(request.chat.id, request.from.id);
    logBot('info', 'Join request approved', { chatId: request.chat.id, userId: request.from.id });
  } catch (e) {
    logBot('error', 'Join approve failed', e instanceof Error ? e.message : e);
    return;
  }

  try {
    await routeUser(fromChat(request.user_chat_id), request.from, { justApproved: true });
  } catch (e) {
    logBot('warn', 'Post-approve message failed', e instanceof Error ? e.message : e);
  }
});

bot.callbackQuery('menu:check_sub', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const hint = hintLang(from.language_code, from.id);
  try {
    if (!(await isChannelMember(from.id))) {
      await ctx.answerCallbackQuery({ text: clip(copy[hint].subscribeMissing, 200), show_alert: true });
      return;
    }
    await ctx.answerCallbackQuery();
    await routeUser(fromCtx(ctx, true), from);
  } catch (e) {
    logBot('error', 'menu:check_sub failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    await ctx.answerCallbackQuery().catch(() => undefined);
    await ctx.reply(copy[hint].serviceDown).catch(() => undefined);
  }
});

bot.callbackQuery('menu:instruction', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  await ctx.answerCallbackQuery();
  const user = await syncUser(from.id, from);
  const lang = pickedLang(user, from.id) ?? langFromTelegram(from.language_code);
  await ctx.reply(copy[lang].instruction(minDeposit), { reply_markup: instructionKeyboard(lang) });
});

bot.callbackQuery('menu:language', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  await ctx.answerCallbackQuery();
  const user = await syncUser(from.id, from);
  const lang = pickedLang(user, from.id) ?? langFromTelegram(from.language_code);
  try {
    await ctx.deleteMessage().catch(() => undefined);
    await replyPhoto(ctx, copy[lang].language(botDisplayName), languageKeyboard());
  } catch (e) {
    logBot('warn', 'menu:language failed', e instanceof Error ? e.message : e);
    await ctx.reply(copy[lang].language(botDisplayName), { reply_markup: languageKeyboard() }).catch(() => undefined);
  }
});

bot.callbackQuery(/^lang:([a-z]{2})$/, async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const requested = ctx.match?.[1] ?? '';
  const hint = hintLang(from.language_code, from.id);
  if (!isLang(requested)) {
    await ctx.answerCallbackQuery();
    return;
  }

  await ctx.answerCallbackQuery();
  const saved = await setUserLanguage(from.id, requested);
  if (!saved || saved.language !== requested) {
    logBot('warn', 'Language save failed', { userId: from.id, lang: requested });
    await ctx.reply(copy[hint].serviceDown).catch(() => undefined);
    return;
  }
  chosenLang.set(from.id, requested);

  try {
    await routeUser(fromCtx(ctx, true), from, { prefer: requested });
  } catch (e) {
    logBot('error', 'lang select failed', e instanceof Error ? e.message : e);
    await ctx.reply(copy[requested].serviceDown).catch(() => undefined);
  }
});

bot.hears(LANGS.map((lang) => copy[lang].depositHeard), async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const hint = hintLang(from.language_code, from.id);

  try {
    const user = await syncUser(from.id, from);
    const lang = pickedLang(user, from.id) ?? hint;
    if (!user) {
      await ctx.reply(copy[lang].serviceDown);
      return;
    }
    if (user.isBanned) {
      await ctx.reply(copy[lang].banned);
      return;
    }
    if (!hasLimitedAccess(user)) {
      await ctx.reply(copy[lang].accessClosed);
      return;
    }
    if (user.status === 'deposited' || user.status === 'vip') {
      await ctx.reply(copy[lang].depositAlready, {
        reply_markup: new InlineKeyboard().webApp(copy[lang].btnSignal, withLang(webAppUrl, lang)),
      });
      return;
    }
    if (user.status === 'pending_deposit') {
      await ctx.reply(copy[lang].depositPending);
      return;
    }

    await claimDeposit(from.id);
    await ctx.reply(copy[lang].depositSent, {
      reply_markup: new InlineKeyboard().webApp(copy[lang].btnOpenApp, withLang(webAppUrl, lang)),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Помилка';
    const userLang = chosenLang.get(from.id) ?? hint;
    logBot('error', 'deposit handler failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    if (msg.includes('NOT_REGISTERED') || msg.includes('platformAccountId')) {
      await ctx.reply(copy[userLang].depositNeedId, {
        reply_markup: new InlineKeyboard().webApp(copy[userLang].btnOpenApp, withLang(webAppUrl, userLang)),
      });
      return;
    }
    if (msg.includes('timed out')) {
      await ctx.reply(copy[userLang].serviceDown);
      return;
    }
    await ctx.reply(`⚠️ ${msg}`).catch(() => undefined);
  }
});

registerAdminHandlers(bot, adminIds, (msg, meta) => logBot('info', msg, meta));

bot.catch((err) => {
  const { ctx, error } = err;
  logBot('error', 'Bot runtime error', {
    updateId: ctx.update.update_id,
    updateType: Object.keys(ctx.update).find((k) => k !== 'update_id'),
    chatId: ctx.chat?.id,
    userId: ctx.from?.id,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  });
});

for (const channel of channels) {
  if (!channel.id && channel.url) {
    logBot(
      'warn',
      'Channel URL has no public username. Set REQUIRED_CHANNEL_ID so membership can be checked. Join requests are still auto-approved.',
      { url: channel.url },
    );
  }
  if (channel.id && !channelLink(channel)) {
    logBot('warn', 'Channel has no URL. Set REQUIRED_CHANNEL_URL so the subscribe button can open it.', {
      id: channel.id,
    });
  }
}

bot.start({
  allowed_updates: ['message', 'callback_query', 'chat_join_request'],
  onStart: async (info) => {
    try {
      await publishProfile();
      logBot('info', 'Bot description published');
    } catch (e) {
      logBot('warn', 'setMyDescription failed', e instanceof Error ? e.message : e);
    }
    logBot('info', `${botDisplayName} @${info.username} started (admins: ${adminIds.length}, channels: ${verifiableChannels.length})`);
  },
});
