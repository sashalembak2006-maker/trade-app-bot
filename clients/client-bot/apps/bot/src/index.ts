import 'dotenv/config';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { Bot, InlineKeyboard, InputFile, type Context } from 'grammy';
import { syncUser, claimDeposit, inviteUser, type SyncedUser } from './api.js';
import { isAdmin, registerAdminHandlers } from './admin.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const token = process.env.BOT_TOKEN;
const botDisplayName = process.env.BOT_DISPLAY_NAME ?? 'CLIENT TRADE BOT';
const webAppUrl =
  process.env.WEBAPP_URL ?? 'http://127.0.0.1:5174';
const pocketUrl = process.env.POCKET_REFERRAL_URL ?? 'https://pocketoption.com';
const depositUrl = process.env.DEPOSIT_URL ?? pocketUrl;
const supportUrl = process.env.SUPPORT_URL ?? 'https://t.me/clienttradebot';
const reviewsUrl = process.env.REVIEWS_URL ?? 'https://t.me/clienttradebot';
const requiredChannelId = process.env.REQUIRED_CHANNEL_ID ?? '';
const requiredChannelUrl = process.env.REQUIRED_CHANNEL_URL ?? '';
const autoInviteOnSubscribe = !['false', '0', 'no'].includes(
  (process.env.AUTO_INVITE_ON_SUBSCRIBE ?? 'true').trim().toLowerCase(),
);
const onboardingVideoFileId = process.env.ONBOARDING_VIDEO_FILE_ID ?? '';
const onboardingVideoUrl = process.env.ONBOARDING_VIDEO_URL ?? '';
const onboardingVideoPath = join(__dirname, '..', 'assets', 'onboarding.mp4');
const welcomeImageUrl = process.env.WELCOME_IMAGE_URL ?? '';
const welcomeLocalPath = join(__dirname, '..', 'assets', 'welcome.png');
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

function buildWelcomeCaption(): string {
  return (
    `${botDisplayName}\n` +
    `Алгоритмічна система аналізу фінансових ринків 📊\n\n` +
    `Інтелектуальний торговий бот нового покоління, що автоматично аналізує ринок і формує сигнали на основі статистичних моделей.\n\n` +
    `Використовує:\n` +
    `• 140+ індикаторів 📈\n` +
    `• Структуру ціни та ринкові патерни\n` +
    `• Алгоритмічний аналіз ліквідності\n\n` +
    `Ринки:\n` +
    `• 60+ валютних пар 💱\n` +
    `• Криптовалюти ₿\n` +
    `• Forex 🌍\n` +
    `• Метали та індекси 📊\n\n` +
    `Система:\n` +
    `• 24/7 автоматичний аналіз\n` +
    `• Сигнали входу/виходу\n` +
    `• Контроль ризику\n` +
    `• Дисципліна та точність\n\n` +
    `Оберіть дію нижче:`
  );
}

function buildWelcomeKeyboard(showWebApp: boolean): InlineKeyboard {
  const kb = new InlineKeyboard()
    .text('📘 Інструкція', 'menu:instruction')
    .url('⭐ Відгуки ↗️', reviewsUrl)
    .row()
    .url('📲 Підтримка ↗️', supportUrl)
    .text('🌐 Змінити мову', 'menu:language')
    .row();

  if (showWebApp && isHttpsUrl(webAppUrl)) {
    kb.webApp('🤖 Отримати сигнал 🤖', webAppUrl);
  }
  return kb;
}

const SERVICE_UNAVAILABLE_MSG =
  '⚠️ Сервіс тимчасово недоступний. Спробуйте /start через 30 сек.';

function subscribeKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (requiredChannelUrl) {
    kb.url('📢 Підписатися на канал', requiredChannelUrl).row();
  }
  kb.text('🔄 Перевірити підписку', 'menu:check_sub');
  return kb;
}

function needsRegistration(user: SyncedUser): boolean {
  if (user.platformAccountId) return false;
  return !['registered', 'pending_deposit', 'deposited', 'vip'].includes(user.status);
}

function channelMatches(chatId: number, username?: string): boolean {
  if (!requiredChannelId) return true;
  if (String(chatId) === requiredChannelId) return true;
  const handle = requiredChannelId.replace(/^@/, '').toLowerCase();
  return Boolean(username && username.toLowerCase() === handle);
}

function registrationKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard().url('📝 Реєстрація', pocketUrl);
  if (isHttpsUrl(webAppUrl)) {
    kb.row().webApp('✅ Я зареєструвався', webAppUrl);
  }
  return kb;
}

function registrationCaption(): string {
  return (
    `Крок 1 · Реєстрація\n\n` +
    `Відео вище показує, як створити акаунт на Pocket Option.\n\n` +
    `1. Натисни «Реєстрація»\n` +
    `2. Вкажи пошту і пароль\n` +
    `3. Постав галочку угоди і натисни Sign Up\n` +
    `4. Підтвердь валюту акаунта і зайди в термінал\n\n` +
    `Коли акаунт готовий, натисни «Я зареєструвався» і вкажи свій Pocket Option ID.`
  );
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

async function sendRegistrationStep(ctx: Context) {
  const caption = registrationCaption();
  const reply_markup = registrationKeyboard();
  try {
    if (onboardingVideoFileId) {
      await ctx.replyWithVideo(onboardingVideoFileId, { caption, reply_markup });
      return;
    }
    if (onboardingVideoUrl) {
      await ctx.replyWithVideo(onboardingVideoUrl, { caption, reply_markup });
      return;
    }
    if (existsSync(onboardingVideoPath)) {
      await ctx.replyWithVideo(new InputFile(onboardingVideoPath), { caption, reply_markup });
      return;
    }
    await ctx.reply(caption, { reply_markup });
  } catch (e) {
    logBot('warn', 'registration video failed, sending text', e instanceof Error ? e.message : e);
    await ctx.reply(caption, { reply_markup }).catch(() => undefined);
  }
}

async function sendAfterSubscription(ctx: Context, user: SyncedUser | null, isBotAdmin: boolean) {
  if (!user) {
    if (isBotAdmin) {
      await sendWelcomeMessage(ctx, true);
    } else {
      await ctx.reply(SERVICE_UNAVAILABLE_MSG);
    }
    return;
  }
  if (user.isBanned) {
    await ctx.reply('⛔ *Доступ заблоковано*\n\nЗверніться до адміністратора.', { parse_mode: 'Markdown' });
    return;
  }
  await grantInvite(Number(user.telegramId));
  if (needsRegistration(user)) {
    await sendRegistrationStep(ctx);
    return;
  }
  const limited = isBotAdmin || hasLimitedAccess(user) || autoInviteOnSubscribe;
  if (!limited) {
    await ctx.reply('🔒 Доступ закритий. Зверніться до адміністратора або очікуйте запрошення.');
    return;
  }
  await sendWelcomeMessage(ctx, true);
}

async function sendWelcomeMessage(ctx: Context, showWebApp: boolean) {
  const caption = buildWelcomeCaption();
  const reply_markup = buildWelcomeKeyboard(showWebApp);

  try {
    if (welcomeImageUrl) {
      await ctx.replyWithPhoto(welcomeImageUrl, { caption, reply_markup });
      return;
    }

    if (existsSync(welcomeLocalPath)) {
      await ctx.replyWithPhoto(new InputFile(welcomeLocalPath), { caption, reply_markup });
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
    const isBotAdmin = isAdmin(String(from.id), adminIds);

    if (!user) {
      if (isBotAdmin) {
        await sendWelcomeMessage(ctx, true);
      } else {
        await ctx.reply(SERVICE_UNAVAILABLE_MSG);
      }
      return;
    }

    if (user.isBanned) {
      await ctx.reply(
        '⛔ *Доступ заблоковано*\n\nЗверніться до адміністратора.',
        { parse_mode: 'Markdown' },
      );
      return;
    }

    const channelOk = await isChannelMember(ctx, from.id);
    if (requiredChannelId && !channelOk) {
      await ctx.reply(
        `📢 *Підпишіться на канал*\n\n` +
          `Для доступу до ${botDisplayName} потрібна підписка на канал клубу.\n` +
          `Якщо канал попросить заявку, її буде прийнято автоматично.\n\n` +
          `Після підписки натисніть «Перевірити підписку».`,
        { parse_mode: 'Markdown', reply_markup: subscribeKeyboard() },
      );
      return;
    }

    await sendAfterSubscription(ctx, user, isBotAdmin);
  } catch (e) {
    logBot('error', 'handleStart failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    await ctx.reply(SERVICE_UNAVAILABLE_MSG).catch(() => undefined);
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
    await ctx.api.sendMessage(
      request.from.id,
      '✅ Заявку прийнято.\n\nНатисни «Перевірити підписку», щоб відкрити крок 1.',
      { reply_markup: subscribeKeyboard() },
    );
  } catch (e) {
    logBot('warn', 'join request approve failed', e instanceof Error ? e.message : e);
  }
});

bot.callbackQuery('menu:check_sub', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  try {
    const channelOk = await isChannelMember(ctx, from.id);
    if (!channelOk) {
      await ctx.answerCallbackQuery({
        text: '❌ Підписку не знайдено. Підпишіться на канал і спробуйте знову.',
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery({ text: '✅ Підписку підтверджено' });

    const user = await syncUser(from.id, from);
    const isBotAdmin = isAdmin(String(from.id), adminIds);
    try {
      if (ctx.callbackQuery.message) {
        await ctx.deleteMessage().catch(() => undefined);
      }
    } catch {
      /* ignore */
    }
    await sendAfterSubscription(ctx, user, isBotAdmin);
  } catch (e) {
    logBot('error', 'menu:check_sub failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    await ctx.answerCallbackQuery().catch(() => undefined);
    await ctx.reply(SERVICE_UNAVAILABLE_MSG).catch(() => undefined);
  }
});

bot.callbackQuery('menu:instruction', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(
    `📘 *Інструкція*\n\n` +
      `1. Натисніть «🤖 Отримати сигнал 🤖» — відкрийте Mini App\n` +
      `2. Зареєструйтесь на Pocket Option (посилання в Mini App)\n` +
      `3. Поповніть депозит (мін. $${process.env.MIN_DEPOSIT_AMOUNT ?? 100})\n` +
      `4. Вкажіть Pocket Option ID у Mini App\n` +
      `5. Підтвердіть депозит — дочекайтесь адміна\n\n` +
      `⚠️ Сигнали є аналітичним прогнозом і не є фінансовою порадою.`,
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .url('📝 Реєстрація', pocketUrl)
        .row()
        .url('💳 Поповнити депозит', depositUrl),
    },
  );
});

bot.callbackQuery('menu:language', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(
    '🌐 *Мова / Language*\n\nОберіть мову інтерфейсу Mini App:',
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard()
        .text('🇺🇦 Українська', 'lang:uk')
        .text('🇬🇧 English', 'lang:en'),
    },
  );
});

bot.callbackQuery(/^lang:(uk|en)$/, async (ctx) => {
  const lang = ctx.match![1];
  await ctx.answerCallbackQuery({ text: lang === 'uk' ? '🇺🇦 Українська' : '🇬🇧 English' });
  await ctx.reply(
    lang === 'uk'
      ? '🇺🇦 Мову можна змінити в налаштуваннях Mini App.'
      : '🇬🇧 Change language in Mini App settings.',
  );
});

bot.hears('💰 Я поповнив депозит', async (ctx) => {
  const from = ctx.from;
  if (!from) return;

  try {
    const user = await syncUser(from.id, from);
    if (!user) {
      await ctx.reply(SERVICE_UNAVAILABLE_MSG);
      return;
    }
    if (user.isBanned) {
      await ctx.reply('⛔ Доступ заблоковано.');
      return;
    }
    if (!hasLimitedAccess(user)) {
      await ctx.reply('🔒 Доступ закритий. Зверніться до адміністратора.');
      return;
    }
    if (user.status === 'deposited' || user.status === 'vip') {
      await ctx.reply('✅ У вас уже є доступ!', {
        reply_markup: new InlineKeyboard().webApp('🤖 Отримати сигнал 🤖', webAppUrl),
      });
      return;
    }
    if (user.status === 'pending_deposit') {
      await ctx.reply('⏳ Заявка вже на розгляді. Дочекайтесь підтвердження адміністратора.');
      return;
    }

    await claimDeposit(from.id);
    await ctx.reply(
      '✅ *Заявку надіслано!*\n\nАдміністратор перевірить депозит і надасть доступ.',
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard().webApp('📱 Відкрити Mini App', webAppUrl),
      },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Помилка';
    logBot('error', 'deposit handler failed', e instanceof Error ? { message: e.message, stack: e.stack } : e);
    if (msg.includes('NOT_REGISTERED') || msg.includes('platformAccountId')) {
      await ctx.reply(
        'Спочатку вкажіть Pocket Option ID у Mini App.',
        { reply_markup: new InlineKeyboard().webApp('📝 Зареєструватися', webAppUrl) },
      );
      return;
    }
    if (msg.includes('timed out')) {
      await ctx.reply(SERVICE_UNAVAILABLE_MSG);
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

bot.start({
  allowed_updates: ['message', 'callback_query', 'chat_join_request'],
  onStart: (info) =>
    logBot('info', `${botDisplayName} @${info.username} started (admins: ${adminIds.length})`),
});
