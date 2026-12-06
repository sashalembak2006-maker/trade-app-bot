import 'dotenv/config';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { Bot, InlineKeyboard, InputFile, type Context } from 'grammy';
import { syncUser, claimDeposit, inviteUser, setUserLanguage, verifyPlatformId, joinGiveaway, checkDeposit, type SyncedUser } from './api.js';
import { isAdminComposing, isOwner, OWNER_TELEGRAM_ID, registerAdminHandlers } from './admin.js';
import { LANGUAGE_BUTTONS, WELCOME_PICK, copy, parseLang, type Lang } from './copy.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const token = process.env.BOT_TOKEN;
const botDisplayName = process.env.BOT_DISPLAY_NAME ?? 'CLIENT TRADE BOT';
const webAppUrl =
  process.env.WEBAPP_URL ?? 'http://127.0.0.1:5174';
const pocketUrl = process.env.POCKET_REFERRAL_URL ?? 'https://pocketoption.com';
const depositUrl = process.env.DEPOSIT_URL ?? pocketUrl;
const questionUrl = process.env.QUESTION_URL || process.env.SUPPORT_URL || 'https://t.me/damir_traiders';
const managerUrl = 'https://t.me/damir_traiders';
const requiredChannelId = process.env.REQUIRED_CHANNEL_ID || '-1005629715424';
const requiredChannelUrl = process.env.REQUIRED_CHANNEL_URL || 'https://t.me/+Fqq5tEQM3fowOTI0';
const autoInviteOnSubscribe = !['false', '0', 'no'].includes(
  (process.env.AUTO_INVITE_ON_SUBSCRIBE ?? 'true').trim().toLowerCase(),
);
const onboardingVideoFileId = process.env.ONBOARDING_VIDEO_FILE_ID ?? '';
const onboardingVideoUrl = process.env.ONBOARDING_VIDEO_URL ?? '';
const onboardingVideoPath = join(__dirname, '..', 'assets', 'onboarding.mp4');
const welcomeImageUrl = process.env.WELCOME_IMAGE_URL ?? '';
const welcomeLocalPath = join(__dirname, '..', 'assets', 'welcome.png');
const accessImageUk = join(__dirname, '..', 'assets', 'access.jpg');
const accessImageEn = join(__dirname, '..', 'assets', 'access-en.jpg');
const depositImageUk = join(__dirname, '..', 'assets', 'deposit.jpg');
const depositImageEn = join(__dirname, '..', 'assets', 'deposit-en.jpg');

function stepPhoto(lang: Lang, ukPath: string, enPath: string): string {
  const path = lang === 'uk' ? ukPath : enPath;
  return existsSync(path) ? path : ukPath;
}
const adminIds = [OWNER_TELEGRAM_ID];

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
const chosenLanguage = new Map<number, Lang>();
const waitingForId = new Set<number>();
const readyForId = new Set<number>();

function langOf(user: SyncedUser | null, userId: number): Lang {
  return chosenLanguage.get(userId) ?? parseLang(user?.language);
}

async function rememberLanguage(userId: number, lang: Lang) {
  chosenLanguage.set(userId, lang);
  try {
    await setUserLanguage(String(userId), lang);
  } catch (e) {
    logBot('warn', 'language save failed', e instanceof Error ? e.message : e);
  }
}

function appUrl(lang: Lang): string {
  try {
    const url = new URL(webAppUrl);
    url.searchParams.set('lang', lang);
    return url.toString();
  } catch {
    return webAppUrl;
  }
}

function hasAppAccess(user: { status: string; hasAppAccess?: boolean }): boolean {
  return (
    user.status === 'deposited' ||
    user.status === 'vip' ||
    (user.hasAppAccess ?? false)
  );
}

function hasLimitedAccess(user: { isBanned: boolean; isInvited?: boolean; status: string; hasAppAccess?: boolean }): boolean {
  if (user.isBanned) return false;
  return Boolean(user.isInvited) || hasAppAccess(user);
}

async function isChannelMember(ctx: Context, userId: number): Promise<boolean> {
  if (!requiredChannelId) return true;
  try {
    const member = await ctx.api.getChatMember(requiredChannelId, userId);
    return ['creator', 'administrator', 'member', 'restricted'].includes(member.status);
  } catch (e) {
    logBot('warn', 'Channel membership check failed', e instanceof Error ? e.message : e);
    return false;
  }
}

function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

function buildWelcomeCaption(lang: Lang): string {
  return `${botDisplayName}\n${copy(lang).welcome}`;
}

function buildWelcomeKeyboard(showWebApp: boolean, lang: Lang): InlineKeyboard {
  const text = copy(lang);
  const kb = new InlineKeyboard()
    .text(text.instructionBtn, 'menu:instruction')
    .text(text.changeLanguage, 'menu:language')
    .row()
    .url(text.support, questionUrl);

  if (showWebApp && isHttpsUrl(appUrl(lang))) {
    kb.row().webApp(text.getSignal, appUrl(lang));
  }
  return kb;
}

function languageKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  LANGUAGE_BUTTONS.forEach((item, index) => {
    kb.text(item.label, `lang:${item.id}`);
    if (index % 2 === 1) kb.row();
  });
  return kb;
}

function subscribeKeyboard(lang: Lang): InlineKeyboard {
  const text = copy(lang);
  const kb = new InlineKeyboard();
  if (requiredChannelUrl) kb.url(text.subscribeBtn, requiredChannelUrl).row();
  kb.text(text.checkBtn, 'menu:check_sub');
  return kb;
}

function hasTerminal(user: SyncedUser): boolean {
  return user.status === 'deposited' || user.status === 'vip' || user.isDepositConfirmed === true || user.isVip === true;
}

function hasRegistration(user: SyncedUser): boolean {
  if (hasTerminal(user)) return true;
  if (user.platformAccountId) return true;
  return user.status === 'registered' || user.status === 'pending_deposit';
}

function money(amount: number | null | undefined): string {
  const value = Number(amount ?? 0);
  if (!Number.isFinite(value) || value <= 0) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function depositFacts(credited?: number) {
  return {
    min: process.env.MIN_DEPOSIT_AMOUNT ?? '50',
    recommended: process.env.RECOMMENDED_DEPOSIT_AMOUNT ?? '300',
    vip: process.env.VIP_DEPOSIT_AMOUNT ?? '888',
    credited: money(credited),
  };
}

function channelMatches(chatId: number, username?: string): boolean {
  if (!requiredChannelId) return true;
  if (String(chatId) === requiredChannelId) return true;
  const handle = requiredChannelId.replace(/^@/, '').toLowerCase();
  return Boolean(username && username.toLowerCase() === handle);
}

function activationKeyboard(lang: Lang): InlineKeyboard {
  const text = copy(lang);
  return new InlineKeyboard()
    .url(text.registerBtn, pocketUrl)
    .row()
    .text(text.checkIdBtn, 'menu:check_id')
    .row()
    .url(text.questionBtn, questionUrl)
    .row()
    .text(text.giveawayBtn, 'menu:giveaway');
}

async function grantInvite(telegramId: number) {
  if (!autoInviteOnSubscribe) return;
  const adminId = adminIds[0] ?? String(telegramId);
  try {
    await inviteUser(String(telegramId), adminId);
  } catch (e) {
    logBot('warn', 'auto invite failed', e instanceof Error ? e.message : e);
  }
}

async function sendRegistrationStep(ctx: Context, lang: Lang) {
  if (ctx.from) readyForId.add(ctx.from.id);
  const text = copy(lang);
  const caption = `🔷 ${botDisplayName}\n${text.activation}`;
  const reply_markup = activationKeyboard(lang);
  const media = { caption, reply_markup };
  try {
    if (onboardingVideoFileId) {
      await ctx.replyWithVideo(onboardingVideoFileId, media);
      return;
    }
    if (onboardingVideoUrl) {
      await ctx.replyWithVideo(onboardingVideoUrl, media);
      return;
    }
    if (existsSync(onboardingVideoPath)) {
      await ctx.replyWithVideo(new InputFile(onboardingVideoPath), media);
      return;
    }
  } catch (e) {
    logBot('warn', 'registration video failed, sending text', e instanceof Error ? e.message : e);
  }
  await ctx.reply(caption, { reply_markup }).catch(() => undefined);
}

async function sendDepositStep(ctx: Context, lang: Lang, credited?: number) {
  const text = copy(lang);
  const caption = text.depositStep(depositFacts(credited));
  const reply_markup = new InlineKeyboard()
    .url(text.topUpBtn, depositUrl)
    .row()
    .text(text.checkDepositBtn, 'menu:check_deposit')
    .row()
    .url(text.managerBtn, managerUrl);
  const extra = { caption, reply_markup, parse_mode: 'HTML' as const };
  try {
    const photo = stepPhoto(lang, depositImageUk, depositImageEn);
    if (existsSync(photo)) {
      await ctx.replyWithPhoto(new InputFile(photo), extra);
      return;
    }
  } catch (e) {
    logBot('warn', 'deposit photo failed, sending text', e instanceof Error ? e.message : e);
  }
  await ctx.reply(caption, { reply_markup, parse_mode: 'HTML' }).catch(() => undefined);
}

async function sendLanguageMenu(ctx: Context) {
  const reply_markup = languageKeyboard();
  try {
    if (welcomeImageUrl) {
      await ctx.replyWithPhoto(welcomeImageUrl, { caption: WELCOME_PICK, reply_markup });
      return;
    }
    if (existsSync(welcomeLocalPath)) {
      await ctx.replyWithPhoto(new InputFile(welcomeLocalPath), { caption: WELCOME_PICK, reply_markup });
      return;
    }
  } catch (e) {
    logBot('warn', 'welcome photo failed, sending text', e instanceof Error ? e.message : e);
  }
  await ctx.reply(WELCOME_PICK, { reply_markup });
}

async function sendSubscribeStep(ctx: Context, lang: Lang) {
  await ctx.reply(copy(lang).subscribe, { parse_mode: 'Markdown', reply_markup: subscribeKeyboard(lang) });
}

async function continueInLanguage(ctx: Context, user: SyncedUser | null, _isBotAdmin: boolean, lang: Lang) {
  if (!user) {
    if (_isBotAdmin) {
      await sendWelcomeMessage(ctx, true, lang);
    } else {
      await ctx.reply(copy(lang).unavailable);
    }
    return;
  }
  if (user.isBanned) {
    await ctx.reply(copy(lang).banned, { parse_mode: 'Markdown' });
    return;
  }
  if (hasTerminal(user)) {
    await sendWelcomeMessage(ctx, true, lang);
    return;
  }
  if (hasRegistration(user)) {
    await sendDepositStep(ctx, lang, user.depositAmount);
    return;
  }
  const channelOk = await isChannelMember(ctx, Number(user.telegramId));
  if (requiredChannelId && !channelOk) {
    await ctx.reply(copy(lang).subscribe, { parse_mode: 'Markdown', reply_markup: subscribeKeyboard(lang) });
    return;
  }
  await grantInvite(Number(user.telegramId));
  await sendRegistrationStep(ctx, lang);
}

async function sendWelcomeMessage(ctx: Context, showWebApp: boolean, lang: Lang) {
  const caption = buildWelcomeCaption(lang);
  const reply_markup = buildWelcomeKeyboard(showWebApp, lang);

  try {
    const photo = stepPhoto(lang, accessImageUk, accessImageEn);
    if (existsSync(photo)) {
      await ctx.replyWithPhoto(new InputFile(photo), { caption, reply_markup });
      return;
    }
    if (welcomeImageUrl) {
      await ctx.replyWithPhoto(welcomeImageUrl, { caption, reply_markup });
      return;
    }

    await ctx.reply(caption, { reply_markup });
  } catch (e) {
    logBot('warn', 'sendWelcomeMessage failed, falling back to text', e instanceof Error ? e.message : e);
    await ctx.reply(caption).catch(() => undefined);
  }
}

async function handleStart(ctx: Context) {
  const from = ctx.from;
  if (!from) return;

  try {
    const user = await syncUser(from.id, from);

    if (user?.isBanned) {
      await ctx.reply(copy(langOf(user, from.id)).banned, { parse_mode: 'Markdown' });
      return;
    }

    if (user?.language) chosenLanguage.set(from.id, parseLang(user.language));
    const lang = langOf(user, from.id);
    if (user && hasTerminal(user)) {
      await sendWelcomeMessage(ctx, true, lang);
      return;
    }
    if (user && hasRegistration(user)) {
      await sendDepositStep(ctx, lang, user.depositAmount);
      return;
    }
    const channelOk = user ? await isChannelMember(ctx, from.id) : false;
    if (requiredChannelId && !channelOk) {
      await sendSubscribeStep(ctx, lang);
      return;
    }
    await sendLanguageMenu(ctx);
  } catch (e) {
    logBot('error', 'handleStart failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    await ctx.reply(copy('uk').unavailable).catch(() => undefined);
  }
}

bot.command('start', handleStart);

bot.on('chat_join_request', async (ctx) => {
  if (!autoInviteOnSubscribe) return;
  const request = ctx.chatJoinRequest;
  if (!channelMatches(request.chat.id, request.chat.username)) return;
  try {
    await ctx.api.approveChatJoinRequest(request.chat.id, request.from.id);
    logBot('info', 'join request approved', { chatId: request.chat.id, userId: request.from.id });
    const user = await syncUser(request.from.id, request.from).catch(() => null);
    const lang = langOf(user, request.from.id);
    await ctx.api.sendMessage(request.from.id, copy(lang).joinAccepted, { reply_markup: subscribeKeyboard(lang) });
  } catch (e) {
    logBot('warn', 'join request approve failed', e instanceof Error ? e.message : e);
  }
});

bot.callbackQuery('menu:check_sub', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  try {
    const user = await syncUser(from.id, from);
    const lang = langOf(user, from.id);
    const channelOk = await isChannelMember(ctx, from.id);
    if (!channelOk) {
      await ctx.answerCallbackQuery({ text: copy(lang).notSubscribed, show_alert: true });
      return;
    }

    await ctx.answerCallbackQuery({ text: copy(lang).subscribed });
    try {
      if (ctx.callbackQuery.message) await ctx.deleteMessage().catch(() => undefined);
    } catch {
      /* ignore */
    }
    if (user && hasTerminal(user)) {
      await sendWelcomeMessage(ctx, true, lang);
      return;
    }
    if (user && hasRegistration(user)) {
      await sendDepositStep(ctx, lang, user.depositAmount);
      return;
    }
    await sendLanguageMenu(ctx);
  } catch (e) {
    logBot('error', 'menu:check_sub failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    await ctx.answerCallbackQuery().catch(() => undefined);
    await ctx.reply(copy(langOf(null, from.id)).unavailable).catch(() => undefined);
  }
});

bot.callbackQuery('menu:instruction', async (ctx) => {
  const from = ctx.from;
  const user = from ? await syncUser(from.id, from).catch(() => null) : null;
  const lang = langOf(user, from?.id ?? 0);
  const text = copy(lang);
  await ctx.answerCallbackQuery();
  await ctx.reply(text.instruction(process.env.MIN_DEPOSIT_AMOUNT ?? '50'), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard().url(text.registerLink, pocketUrl).row().url(text.depositLink, depositUrl),
  });
});

bot.callbackQuery('menu:check_id', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  waitingForId.add(from.id);
  const lang = langOf(null, from.id);
  await ctx.answerCallbackQuery();
  await ctx.reply(copy(lang).sendId);
});

bot.callbackQuery('menu:giveaway', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const user = await syncUser(from.id, from).catch(() => null);
  const lang = langOf(user, from.id);
  const text = copy(lang);
  try {
    const result = await joinGiveaway(String(from.id));
    await ctx.answerCallbackQuery();
    await ctx.reply(result.joined ? text.giveawayJoined(result.total) : text.giveawayAlready(result.total));
  } catch (e) {
    logBot('warn', 'giveaway join failed', e instanceof Error ? e.message : e);
    await ctx.answerCallbackQuery({ text: text.unavailable, show_alert: true }).catch(() => undefined);
  }
});

registerAdminHandlers(bot, (msg, meta) => logBot('info', msg, meta));

bot.on('message:text', async (ctx, next) => {
  const from = ctx.from;
  if (!from) return next();
  if (isAdminComposing(String(from.id))) return next();
  const raw = ctx.message.text.trim();
  if (raw.startsWith('/')) return next();
  const waiting = waitingForId.has(from.id);
  const looksLikeId = /^\d{4,16}$/.test(raw);
  if (!waiting && !looksLikeId) return next();
  if (!waiting && !readyForId.has(from.id)) {
    const lang = langOf(null, from.id);
    if (!(await isChannelMember(ctx, from.id))) {
      await sendSubscribeStep(ctx, lang);
      return;
    }
    await sendLanguageMenu(ctx);
    return;
  }

  const user = await syncUser(from.id, from).catch(() => null);
  const lang = langOf(user, from.id);
  const text = copy(lang);
  if (!waiting && user?.platformAccountId) return next();
  if (!looksLikeId) {
    await ctx.reply(text.idBad);
    return;
  }
  try {
    const verified = await verifyPlatformId(String(from.id), raw);
    waitingForId.delete(from.id);
    if (verified.deposited) {
      await sendWelcomeMessage(ctx, true, lang);
      return;
    }
    await sendDepositStep(ctx, lang, verified.amount ?? 0);
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    waitingForId.add(from.id);
    if (msg.includes('POSTBACK_MISS')) {
      await ctx.reply(text.idMissing);
      return;
    }
    if (msg.includes('ID_TAKEN')) {
      await ctx.reply(text.idTaken);
      return;
    }
    if (msg.includes('BAD_ID')) {
      await ctx.reply(text.idBad);
      return;
    }
    logBot('warn', 'ID check failed', msg);
    await ctx.reply(text.unavailable);
  }
});

bot.callbackQuery('menu:check_deposit', async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const user = await syncUser(from.id, from).catch(() => null);
  const lang = langOf(user, from.id);
  const text = copy(lang);
  try {
    const result = await checkDeposit(String(from.id));
    await ctx.answerCallbackQuery();
    if (result.activated) {
      await ctx.reply(text.depositReady);
      await sendWelcomeMessage(ctx, true, lang);
      return;
    }
    await ctx.reply(text.depositWaiting(money(result.amount), process.env.MIN_DEPOSIT_AMOUNT ?? '50'));
  } catch (e) {
    const msg = e instanceof Error ? e.message : '';
    logBot('warn', 'deposit check failed', msg);
    if (msg.includes('NOT_REGISTERED')) {
      await ctx.answerCallbackQuery({ text: text.needId, show_alert: true }).catch(() => undefined);
      return;
    }
    await ctx.answerCallbackQuery({ text: text.unavailable, show_alert: true }).catch(() => undefined);
  }
});

bot.callbackQuery('menu:language', async (ctx) => {
  const from = ctx.from;
  const user = from ? await syncUser(from.id, from).catch(() => null) : null;
  const lang = langOf(user, from?.id ?? 0);
  await ctx.answerCallbackQuery();
  await ctx.reply(copy(lang).languageTitle, { parse_mode: 'Markdown', reply_markup: languageKeyboard() });
});

bot.callbackQuery(/^lang:(uk|ru|en|hi)$/, async (ctx) => {
  const from = ctx.from;
  if (!from) return;
  const lang = parseLang(ctx.match![1]);
  await rememberLanguage(from.id, lang);
  await ctx.answerCallbackQuery({ text: copy(lang).languageSaved });
  try {
    const user = await syncUser(from.id, from);
    await continueInLanguage(ctx, user, isOwner(from), lang);
  } catch (e) {
    logBot('error', 'language choice failed', e instanceof Error ? e.message : e);
    await ctx.reply(copy(lang).unavailable).catch(() => undefined);
  }
});

bot.hears('💰 Я поповнив депозит', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  try {
    const user = await syncUser(from.id, from);
    const lang = langOf(user, from.id);
    const text = copy(lang);
    if (!user) {
      await ctx.reply(text.unavailable);
      return;
    }
    if (user.isBanned) {
      await ctx.reply(text.blockedShort);
      return;
    }
    if (!hasLimitedAccess(user)) {
      await ctx.reply(text.closed);
      return;
    }
    if (user.status === 'deposited' || user.status === 'vip') {
      const kb = new InlineKeyboard();
      if (isHttpsUrl(appUrl(lang))) kb.webApp(text.getSignal, appUrl(lang));
      await ctx.reply(text.alreadyAccess, { reply_markup: kb });
      return;
    }
    if (user.status === 'pending_deposit') {
      await ctx.reply(text.depositPending);
      return;
    }

    await claimDeposit(from.id);
    const kb = new InlineKeyboard();
    if (isHttpsUrl(appUrl(lang))) kb.webApp(text.registeredBtn, appUrl(lang));
    await ctx.reply(text.depositSent, { parse_mode: 'Markdown', reply_markup: kb });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Помилка';
    const text = copy(langOf(null, from.id));
    logBot('error', 'deposit handler failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    if (msg.includes('NOT_REGISTERED') || msg.includes('platformAccountId')) {
      const kb = new InlineKeyboard();
      if (isHttpsUrl(appUrl(langOf(null, from.id)))) kb.webApp(text.registerBtn, appUrl(langOf(null, from.id)));
      await ctx.reply(text.needId, { reply_markup: kb });
      return;
    }
    if (msg.includes('timed out')) {
      await ctx.reply(text.unavailable);
      return;
    }
    await ctx.reply(`⚠️ ${msg}`).catch(() => undefined);
  }
});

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

bot.start({
  allowed_updates: ['message', 'callback_query', 'chat_join_request'],
  onStart: (info) =>
    logBot('info', `${botDisplayName} @${info.username} started (admins: ${adminIds.length})`),
});
