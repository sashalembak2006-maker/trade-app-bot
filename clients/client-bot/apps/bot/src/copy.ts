export type Lang = 'uk' | 'ru' | 'en' | 'hi';

export const LANGS: Lang[] = ['uk', 'ru', 'en', 'hi'];

export function parseLang(value: string | undefined | null): Lang {
  if (value === 'ru' || value === 'en' || value === 'hi' || value === 'uk') return value;
  return 'uk';
}

export type BotCopy = {
  banned: string;
  unavailable: string;
  subscribe: string;
  subscribeBtn: string;
  checkBtn: string;
  notSubscribed: string;
  subscribed: string;
  joinAccepted: string;
  registration: string;
  registerBtn: string;
  registeredBtn: string;
  activation: string;
  depositStep: (input: { min: string; recommended: string; vip: string; credited: string }) => string;
  topUpBtn: string;
  checkDepositBtn: string;
  managerBtn: string;
  depositWaiting: (credited: string, min: string) => string;
  depositReady: string;
  checkIdBtn: string;
  questionBtn: string;
  giveawayBtn: string;
  sendId: string;
  idOk: (id: string) => string;
  idMissing: string;
  idBad: string;
  idTaken: string;
  giveawayJoined: (total: number) => string;
  giveawayAlready: (total: number) => string;
  closed: string;
  instruction: (minDeposit: string) => string;
  registerLink: string;
  depositLink: string;
  languageTitle: string;
  languageSaved: string;
  getSignal: string;
  support: string;
  reviews: string;
  changeLanguage: string;
  instructionBtn: string;
  welcome: string;
  alreadyAccess: string;
  depositPending: string;
  depositSent: string;
  needId: string;
  blockedShort: string;
};

const uk: BotCopy = {
  banned: '⛔ *Доступ заблоковано*\n\nЗверніться до адміністратора.',
  unavailable: '⚠️ Сервіс тимчасово недоступний. Спробуйте /start через 30 сек.',
  subscribe:
    '◆  *Канал клубу*\n\n' +
    'Перед реєстрацією потрібне членство в каналі «Команда Даміра».\n' +
    'Заявку на вступ бот приймає сам.\n\n' +
    'Коли заявку прийнято, натисніть «Перевірити підписку».',
  subscribeBtn: 'Підписатися на канал',
  checkBtn: 'Перевірити підписку',
  notSubscribed: 'Підписку ще не видно. Відкрийте канал, дочекайтесь вступу і перевірте знову.',
  subscribed: 'Підписку підтверджено',
  joinAccepted: 'Заявку прийнято.\n\nНатисніть «Перевірити підписку», щоб відкрити крок 1.',
  registration:
    'Крок 1 · Реєстрація\n\n' +
    'Відео вище показує, як створити акаунт на Pocket Option.\n\n' +
    '1. Натисни «Реєстрація»\n' +
    '2. Вкажи пошту і пароль\n' +
    '3. Постав галочку угоди і натисни Sign Up\n' +
    '4. Підтвердь валюту акаунта і зайди в термінал\n\n' +
    'Коли акаунт готовий, натисни «Я зареєструвався» і вкажи свій Pocket Option ID.',
  registerBtn: 'Зареєструватися',
  registeredBtn: '✅ Я зареєструвався',
  activation:
    'Алгоритмічний термінал для OTC\n\n' +
    'Усередині клубу\n' +
    '·  140+ індикаторів і патернів ціни\n' +
    '·  аналіз ринку цілодобово\n' +
    '·  сигнали CALL / PUT\n' +
    '·  контроль ризику і статистика\n\n' +
    'Крок 1  ·  Реєстрація\n\n' +
    '1.  Відкрийте новий акаунт Pocket Option за кнопкою нижче.\n' +
    '2.  Перегляньте відео в цьому повідомленні.\n' +
    '3.  Надішліть сюди ID нового акаунта.\n\n' +
    'Старий акаунт не підійде. Потрібен новий, створений саме з цього посилання.\n' +
    'Поки ID не підтверджено, цей крок лишається відкритим. Далі буде депозит.',
  depositStep: ({ min, recommended, vip, credited }) =>
    '<b>Клуб Даміра | Trading Bot</b> 💎\n\n' +
    '<b>Крок 02 · Активація капіталу</b>\n\n' +
    'ID успішно верифіковано. Для отримання доступу до торгового терміналу поповніть баланс.\n\n' +
    '<b>БАЗОВИЙ ДОСТУП</b>\n' +
    `▪️ Мінімальний депозит: <b>$${min}</b>\n` +
    `▪️ Рекомендовано: <b>$${recommended}</b>\n` +
    `▪️ Зараховано: <b>$${credited}</b>\n\n` +
    '<b>VIP STATUS</b> 👑\n' +
    `▪️ Від $${vip} сумарного депозиту\n` +
    `▪️ Активація одним поповненням: <b>$${vip} без бонусів</b>\n` +
    "▪️ Обов'язково без промокоду\n\n" +
    'Після зарахування депозиту доступ активується автоматично протягом 1–2 хвилин.\n\n' +
    '<b>ЯКЩО ДЕПОЗИТ ЗРОБЛЕНО, А ДОСТУП НЕ ОТРИМАНО:</b>\n\n' +
    "Натисніть кнопку <b>«Зв'язатися з менеджером»</b> та надішліть йому ID свого акаунту. Менеджер перевірить депозит і надасть доступ вручну.",
  topUpBtn: 'ПОПОВНИТИ БАЛАНС',
  checkDepositBtn: 'ПЕРЕВІРИТИ ДЕПОЗИТ',
  managerBtn: "👤 Зв'язатися з менеджером",
  depositWaiting: (credited, min) =>
    'Депозит ще не зараховано.\n\n' +
    `Зараховано: $${credited}\n` +
    `Мінімальний депозит: $${min}\n\n` +
    'Поповнення зазвичай доходить за 1–2 хвилини. Після цього натисніть «Перевірити депозит» ще раз.',
  depositReady: 'Депозит підтверджено. Термінал відкрито.',
  checkIdBtn: 'Перевірити ID',
  questionBtn: '💬 Поставити запитання',
  giveawayBtn: '🎁 УЧАСТВУВАТИ В РОЗІГРАШІ',
  sendId: 'Надішліть Pocket Option ID одним повідомленням. Лише цифри, без пробілів.',
  idOk: (id) => `ID ${id} підтверджено.`,
  idMissing:
    'Цей ID не збігся з реєстрацією.\n\n' +
    'Надішліть ID того акаунта, який щойно створили за кнопкою «Зареєструватися».\n' +
    'Крок 1 лишається відкритим, доки ID не буде підтверджено.',
  idBad: 'ID складається лише з цифр. Надішліть його одним повідомленням.',
  idTaken: 'Цей Pocket Option ID уже прив’язаний до іншого Telegram. Надішліть ID свого нового акаунта.',
  giveawayJoined: (total) => `🎁 Ти в розіграші.\nУчасників: ${total}`,
  giveawayAlready: (total) => `🎁 Ти вже береш участь.\nУчасників: ${total}`,
  closed: '🔒 Доступ закритий. Зверніться до адміністратора або очікуйте запрошення.',
  instruction: (min) =>
    '📘 *Інструкція*\n\n' +
    '1. Натисніть «Отримати сигнал» і відкрийте Mini App\n' +
    '2. Зареєструйтесь на Pocket Option\n' +
    `3. Поповніть депозит (мін. $${min})\n` +
    '4. Вкажіть Pocket Option ID у Mini App\n' +
    '5. Підтвердіть депозит і дочекайтесь адміна\n\n' +
    '⚠️ Сигнали є аналітичним прогнозом і не є фінансовою порадою.',
  registerLink: '📝 Реєстрація',
  depositLink: 'Поповнити депозит',
  languageTitle: '🌐 *Мова*\n\nОберіть мову. Далі реєстрація і всі кроки будуть цією мовою.',
  languageSaved: 'Мову збережено',
  getSignal: '🤖 Отримати сигнал 🤖',
  support: '📲 Підтримка ↗️',
  reviews: '⭐ Відгуки ↗️',
  changeLanguage: '🌐 Змінити мову',
  instructionBtn: '📘 Інструкція',
  welcome:
    'Алгоритмічна система аналізу фінансових ринків 📊\n\n' +
    'Інтелектуальний торговий бот нового покоління, що автоматично аналізує ринок і формує сигнали на основі статистичних моделей.\n\n' +
    'Використовує:\n' +
    '• 140+ індикаторів 📈\n' +
    '• Структуру ціни та ринкові патерни\n' +
    '• Алгоритмічний аналіз ліквідності\n\n' +
    'Ринки:\n' +
    '• 60+ валютних пар 💱\n' +
    '• Криптовалюти ₿\n' +
    '• Forex 🌍\n' +
    '• Метали та індекси 📊\n\n' +
    'Система:\n' +
    '• 24/7 автоматичний аналіз\n' +
    '• Сигнали входу/виходу\n' +
    '• Контроль ризику\n' +
    '• Дисципліна та точність\n\n' +
    'Оберіть дію нижче:',
  alreadyAccess: '✅ У вас уже є доступ!',
  depositPending: '⏳ Заявка вже на розгляді. Дочекайтесь підтвердження адміністратора.',
  depositSent: '✅ *Заявку надіслано!*\n\nАдміністратор перевірить депозит і надасть доступ.',
  needId: 'Спочатку вкажіть Pocket Option ID у Mini App.',
  blockedShort: '⛔ Доступ заблоковано.',
};

const ru: BotCopy = {
  banned: '⛔ *Доступ заблокирован*\n\nНапишите администратору.',
  unavailable: '⚠️ Сервис временно недоступен. Напишите /start через 30 сек.',
  subscribe:
    '◆  *Канал клуба*\n\n' +
    'Перед регистрацией нужно членство в канале «Команда Дамира».\n' +
    'Заявку на вступление бот принимает сам.\n\n' +
    'Когда заявку приняли, нажмите «Проверить подписку».',
  subscribeBtn: 'Подписаться на канал',
  checkBtn: 'Проверить подписку',
  notSubscribed: 'Подписка ещё не видна. Откройте канал, дождитесь вступления и проверьте снова.',
  subscribed: 'Подписка подтверждена',
  joinAccepted: 'Заявку приняли.\n\nНажмите «Проверить подписку», чтобы открыть шаг 1.',
  registration:
    'Шаг 1 · Регистрация\n\n' +
    'Видео выше показывает, как создать аккаунт на Pocket Option.\n\n' +
    '1. Нажми «Регистрация»\n' +
    '2. Укажи почту и пароль\n' +
    '3. Поставь галочку соглашения и нажми Sign Up\n' +
    '4. Подтверди валюту аккаунта и зайди в терминал\n\n' +
    'Когда аккаунт готов, нажми «Я зарегистрировался» и укажи свой Pocket Option ID.',
  registerBtn: 'Зарегистрироваться',
  registeredBtn: '✅ Я зарегистрировался',
  activation:
    'Алгоритмический терминал для OTC\n\n' +
    'Внутри клуба\n' +
    '·  140+ индикаторов и паттернов цены\n' +
    '·  анализ рынка круглосуточно\n' +
    '·  сигналы CALL / PUT\n' +
    '·  контроль риска и статистика\n\n' +
    'Шаг 1  ·  Регистрация\n\n' +
    '1.  Откройте новый аккаунт Pocket Option по кнопке ниже.\n' +
    '2.  Посмотрите видео в этом сообщении.\n' +
    '3.  Пришлите сюда ID нового аккаунта.\n\n' +
    'Старый аккаунт не подойдёт. Нужен новый, созданный именно по этой ссылке.\n' +
    'Пока ID не подтверждён, этот шаг остаётся открытым. Дальше будет депозит.',
  depositStep: ({ min, recommended, vip, credited }) =>
    '<b>Клуб Дамира | Trading Bot</b> 💎\n\n' +
    '<b>Шаг 02 · Активация капитала</b>\n\n' +
    'ID успешно верифицирован. Для доступа к торговому терминалу пополните баланс.\n\n' +
    '<b>БАЗОВЫЙ ДОСТУП</b>\n' +
    `▪️ Минимальный депозит: <b>$${min}</b>\n` +
    `▪️ Рекомендовано: <b>$${recommended}</b>\n` +
    `▪️ Зачислено: <b>$${credited}</b>\n\n` +
    '<b>VIP STATUS</b> 👑\n' +
    `▪️ От $${vip} суммарного депозита\n` +
    `▪️ Активация одним пополнением: <b>$${vip} без бонусов</b>\n` +
    '▪️ Обязательно без промокода\n\n' +
    'После зачисления депозита доступ открывается автоматически в течение 1–2 минут.\n\n' +
    '<b>ЕСЛИ ДЕПОЗИТ СДЕЛАН, А ДОСТУП НЕ ОТКРЫЛСЯ:</b>\n\n' +
    'Нажмите кнопку <b>«Связаться с менеджером»</b> и отправьте ему ID своего аккаунта. Менеджер проверит депозит и откроет доступ вручную.',
  topUpBtn: 'ПОПОЛНИТЬ БАЛАНС',
  checkDepositBtn: 'ПРОВЕРИТЬ ДЕПОЗИТ',
  managerBtn: '👤 Связаться с менеджером',
  depositWaiting: (credited, min) =>
    'Депозит ещё не зачислен.\n\n' +
    `Зачислено: $${credited}\n` +
    `Минимальный депозит: $${min}\n\n` +
    'Пополнение обычно доходит за 1–2 минуты. После этого нажмите «Проверить депозит» ещё раз.',
  depositReady: 'Депозит подтверждён. Терминал открыт.',
  checkIdBtn: 'Проверить ID',
  questionBtn: '💬 Задать вопрос',
  giveawayBtn: '🎁 УЧАСТВОВАТЬ В РОЗЫГРЫШЕ',
  sendId: 'Пришлите Pocket Option ID одним сообщением. Только цифры, без пробелов.',
  idOk: (id) => `ID ${id} подтверждён.`,
  idMissing:
    'Этот ID не совпал с регистрацией.\n\n' +
    'Пришлите ID того аккаунта, который только что создали по кнопке «Зарегистрироваться».\n' +
    'Шаг 1 остаётся открытым, пока ID не подтверждён.',
  idBad: 'ID состоит только из цифр. Пришлите его одним сообщением.',
  idTaken: 'Этот Pocket Option ID уже привязан к другому Telegram. Пришлите ID своего нового аккаунта.',
  giveawayJoined: (total) => `🎁 Ты в розыгрыше.\nУчастников: ${total}`,
  giveawayAlready: (total) => `🎁 Ты уже участвуешь.\nУчастников: ${total}`,
  closed: '🔒 Доступ закрыт. Напишите администратору или дождитесь приглашения.',
  instruction: (min) =>
    '📘 *Инструкция*\n\n' +
    '1. Нажмите «Получить сигнал» и откройте Mini App\n' +
    '2. Зарегистрируйтесь на Pocket Option\n' +
    `3. Пополните депозит (мин. $${min})\n` +
    '4. Укажите Pocket Option ID в Mini App\n' +
    '5. Подтвердите депозит и дождитесь админа\n\n' +
    '⚠️ Сигналы — аналитический прогноз, а не финансовый совет.',
  registerLink: '📝 Регистрация',
  depositLink: 'Пополнить депозит',
  languageTitle: '🌐 *Язык*\n\nВыберите язык. Дальше регистрация и все шаги будут на нём.',
  languageSaved: 'Язык сохранён',
  getSignal: '🤖 Получить сигнал 🤖',
  support: '📲 Поддержка ↗️',
  reviews: '⭐ Отзывы ↗️',
  changeLanguage: '🌐 Сменить язык',
  instructionBtn: '📘 Инструкция',
  welcome:
    'Алгоритмическая система анализа финансовых рынков 📊\n\n' +
    'Интеллектуальный торговый бот нового поколения, который автоматически анализирует рынок и формирует сигналы на основе статистических моделей.\n\n' +
    'Использует:\n' +
    '• 140+ индикаторов 📈\n' +
    '• Структуру цены и рыночные паттерны\n' +
    '• Алгоритмический анализ ликвидности\n\n' +
    'Рынки:\n' +
    '• 60+ валютных пар 💱\n' +
    '• Криптовалюты ₿\n' +
    '• Forex 🌍\n' +
    '• Металлы и индексы 📊\n\n' +
    'Система:\n' +
    '• Круглосуточный автоматический анализ\n' +
    '• Сигналы входа и выхода\n' +
    '• Контроль риска\n' +
    '• Дисциплина и точность\n\n' +
    'Выберите действие ниже:',
  alreadyAccess: '✅ У вас уже есть доступ!',
  depositPending: '⏳ Заявка уже на проверке. Дождитесь подтверждения администратора.',
  depositSent: '✅ *Заявку отправили!*\n\nАдминистратор проверит депозит и откроет доступ.',
  needId: 'Сначала укажите Pocket Option ID в Mini App.',
  blockedShort: '⛔ Доступ заблокирован.',
};

const en: BotCopy = {
  banned: '⛔ *Access is blocked*\n\nContact the administrator.',
  unavailable: '⚠️ The service is temporarily unavailable. Send /start again in 30 seconds.',
  subscribe:
    '◆  *Club channel*\n\n' +
    'Registration starts after you join Damir’s channel.\n' +
    'The bot accepts the join request itself.\n\n' +
    'When you are in, tap “Check subscription”.',
  subscribeBtn: 'Join the channel',
  checkBtn: 'Check subscription',
  notSubscribed: 'The subscription is not visible yet. Open the channel, wait to be accepted, then check again.',
  subscribed: 'Subscription confirmed',
  joinAccepted: 'Your request was accepted.\n\nTap “Check subscription” to open step 1.',
  registration:
    'Step 1 · Registration\n\n' +
    'The video above shows how to create a Pocket Option account.\n\n' +
    '1. Tap “Registration”\n' +
    '2. Enter your email and password\n' +
    '3. Accept the agreement and tap Sign Up\n' +
    '4. Confirm the account currency and open the terminal\n\n' +
    'When the account is ready, tap “I have registered” and enter your Pocket Option ID.',
  registerBtn: 'Register',
  registeredBtn: '✅ I have registered',
  activation:
    'An algorithmic terminal for OTC\n\n' +
    'Inside the club\n' +
    '·  140+ indicators and price patterns\n' +
    '·  market analysis around the clock\n' +
    '·  CALL / PUT signals\n' +
    '·  risk control and statistics\n\n' +
    'Step 1  ·  Registration\n\n' +
    '1.  Open a new Pocket Option account with the button below.\n' +
    '2.  Watch the video in this message.\n' +
    '3.  Send the ID of that new account here.\n\n' +
    'An older account will not do. It has to be a new one, opened from this link.\n' +
    'This step stays open until the ID is confirmed. The deposit comes next.',
  depositStep: ({ min, recommended, vip, credited }) =>
    '<b>Damir Club | Trading Bot</b> 💎\n\n' +
    '<b>Step 02 · Capital activation</b>\n\n' +
    'Your ID is verified. Top up the balance to open the trading terminal.\n\n' +
    '<b>BASIC ACCESS</b>\n' +
    `▪️ Minimum deposit: <b>$${min}</b>\n` +
    `▪️ Recommended: <b>$${recommended}</b>\n` +
    `▪️ Credited: <b>$${credited}</b>\n\n` +
    '<b>VIP STATUS</b> 👑\n' +
    `▪️ From a total deposit of $${vip}\n` +
    `▪️ One payment: <b>$${vip} with no bonus</b>\n` +
    '▪️ No promo code\n\n' +
    'After the deposit is credited, access opens automatically within 1–2 minutes.\n\n' +
    '<b>IF YOU PAID AND ACCESS DID NOT OPEN:</b>\n\n' +
    'Tap <b>“Contact the manager”</b> and send your account ID. The manager will check the deposit and open access manually.',
  topUpBtn: 'TOP UP BALANCE',
  checkDepositBtn: 'CHECK DEPOSIT',
  managerBtn: '👤 Contact the manager',
  depositWaiting: (credited, min) =>
    'The deposit is not credited yet.\n\n' +
    `Credited: $${credited}\n` +
    `Minimum deposit: $${min}\n\n` +
    'A payment usually arrives in 1–2 minutes. Then tap “Check deposit” again.',
  depositReady: 'Deposit confirmed. The terminal is open.',
  checkIdBtn: 'Check ID',
  questionBtn: '💬 Ask a question',
  giveawayBtn: '🎁 JOIN THE GIVEAWAY',
  sendId: 'Send your Pocket Option ID in one message. Digits only, no spaces.',
  idOk: (id) => `ID ${id} is confirmed.`,
  idMissing:
    'This ID does not match the registration.\n\n' +
    'Send the ID of the account you just opened with the “Register” button.\n' +
    'Step 1 stays open until the ID is confirmed.',
  idBad: 'An ID is digits only. Send it in one message.',
  idTaken: 'This Pocket Option ID is already linked to another Telegram. Send the ID of your new account.',
  giveawayJoined: (total) => `🎁 You are in the giveaway.\nEntries: ${total}`,
  giveawayAlready: (total) => `🎁 You are already in.\nEntries: ${total}`,
  closed: '🔒 Access is closed. Contact the administrator or wait for an invite.',
  instruction: (min) =>
    '📘 *Instructions*\n\n' +
    '1. Tap “Get a signal” and open the Mini App\n' +
    '2. Register on Pocket Option\n' +
    `3. Make a deposit (min. $${min})\n` +
    '4. Enter your Pocket Option ID in the Mini App\n' +
    '5. Confirm the deposit and wait for an admin\n\n' +
    '⚠️ Signals are an analytical view, not financial advice.',
  registerLink: '📝 Registration',
  depositLink: 'Make a deposit',
  languageTitle: '🌐 *Language*\n\nChoose a language. Registration and every next step stay in that language.',
  languageSaved: 'Language saved',
  getSignal: '🤖 Get a signal 🤖',
  support: '📲 Support ↗️',
  reviews: '⭐ Reviews ↗️',
  changeLanguage: '🌐 Change language',
  instructionBtn: '📘 Instructions',
  welcome:
    'An algorithmic system for reading the financial markets 📊\n\n' +
    'A new-generation trading bot that reads the market and builds signals from statistical models.\n\n' +
    'It uses:\n' +
    '• 140+ indicators 📈\n' +
    '• Price structure and market patterns\n' +
    '• Algorithmic liquidity analysis\n\n' +
    'Markets:\n' +
    '• 60+ currency pairs 💱\n' +
    '• Crypto ₿\n' +
    '• Forex 🌍\n' +
    '• Metals and indices 📊\n\n' +
    'System:\n' +
    '• Automatic analysis 24/7\n' +
    '• Entry and exit signals\n' +
    '• Risk control\n' +
    '• Discipline and precision\n\n' +
    'Choose an action below:',
  alreadyAccess: '✅ You already have access!',
  depositPending: '⏳ The request is already being reviewed. Wait for the administrator.',
  depositSent: '✅ *Request sent!*\n\nAn administrator will check the deposit and open access.',
  needId: 'Enter your Pocket Option ID in the Mini App first.',
  blockedShort: '⛔ Access is blocked.',
};

const hi: BotCopy = {
  banned: '⛔ *पहुँच बंद है*\n\nप्रशासक से संपर्क करें।',
  unavailable: '⚠️ सेवा अभी उपलब्ध नहीं है। 30 सेकंड बाद /start लिखें।',
  subscribe:
    '◆  *क्लब चैनल*\n\n' +
    'पंजीकरण से पहले दामिर के चैनल की सदस्यता चाहिए।\n' +
    'शामिल होने का अनुरोध बॉट खुद स्वीकार करता है।\n\n' +
    'जब आप अंदर हों, «सदस्यता जाँचें» दबाएँ।',
  subscribeBtn: 'चैनल से जुड़ें',
  checkBtn: 'सदस्यता जाँचें',
  notSubscribed: 'सदस्यता अभी नहीं दिख रही। चैनल खोलें, स्वीकृति का इंतज़ार करें, फिर जाँचें।',
  subscribed: 'सदस्यता पुष्टि हो गई',
  joinAccepted: 'आपका अनुरोध स्वीकार हो गया।\n\nचरण 1 खोलने के लिए «सदस्यता जाँचें» दबाएँ।',
  registration:
    'चरण 1 · पंजीकरण\n\n' +
    'ऊपर का वीडियो Pocket Option खाता बनाना दिखाता है।\n\n' +
    '1. «पंजीकरण» दबाएँ\n' +
    '2. ईमेल और पासवर्ड लिखें\n' +
    '3. समझौते पर निशान लगाएँ और Sign Up दबाएँ\n' +
    '4. खाते की मुद्रा पुष्टि करें और टर्मिनल खोलें\n\n' +
    'खाता तैयार हो तो «मैंने पंजीकरण कर लिया» दबाएँ और अपना Pocket Option ID लिखें।',
  registerBtn: 'पंजीकरण करें',
  registeredBtn: '✅ मैंने पंजीकरण कर लिया',
  activation:
    'OTC के लिए एल्गोरिदमिक टर्मिनल\n\n' +
    'क्लब के अंदर\n' +
    '·  140+ इंडिकेटर और कीमत के पैटर्न\n' +
    '·  चौबीसों घंटे बाज़ार का विश्लेषण\n' +
    '·  CALL / PUT सिग्नल\n' +
    '·  जोखिम नियंत्रण और आँकड़े\n\n' +
    'चरण 1  ·  पंजीकरण\n\n' +
    '1.  नीचे की बटन से Pocket Option का नया खाता खोलें।\n' +
    '2.  इसी संदेश का वीडियो देखें।\n' +
    '3.  उस नए खाते का ID यहाँ भेजें।\n\n' +
    'पुराना खाता काम नहीं करेगा। खाता इसी लिंक से नया बना हो।\n' +
    'ID पुष्टि होने तक यह चरण खुला रहता है। इसके बाद जमा है।',
  depositStep: ({ min, recommended, vip, credited }) =>
    '<b>दामिर क्लब | Trading Bot</b> 💎\n\n' +
    '<b>चरण 02 · पूंजी सक्रिय करना</b>\n\n' +
    'ID पुष्टि हो गया। ट्रेडिंग टर्मिनल खोलने के लिए बैलेंस जोड़ें।\n\n' +
    '<b>बेसिक पहुँच</b>\n' +
    `▪️ न्यूनतम जमा: <b>$${min}</b>\n` +
    `▪️ सुझाव: <b>$${recommended}</b>\n` +
    `▪️ जमा हुआ: <b>$${credited}</b>\n\n` +
    '<b>VIP STATUS</b> 👑\n' +
    `▪️ कुल जमा $${vip} से\n` +
    `▪️ एक भुगतान: <b>$${vip}, बिना बोनस</b>\n` +
    '▪️ प्रोमो कोड के बिना\n\n' +
    'जमा पहुँचने के बाद पहुँच 1–2 मिनट में अपने आप खुलती है।\n\n' +
    '<b>अगर जमा हो गया और पहुँच नहीं खुली:</b>\n\n' +
    '<b>«मैनेजर से बात करें»</b> दबाएँ और अपना खाता ID भेजें। मैनेजर जमा जाँचकर पहुँच खुद खोलेगा।',
  topUpBtn: 'बैलेंस जोड़ें',
  checkDepositBtn: 'जमा जाँचें',
  managerBtn: '👤 मैनेजर से बात करें',
  depositWaiting: (credited, min) =>
    'जमा अभी नहीं पहुँची।\n\n' +
    `जमा हुआ: $${credited}\n` +
    `न्यूनतम जमा: $${min}\n\n` +
    'भुगतान आमतौर पर 1–2 मिनट में आता है। फिर «जमा जाँचें» फिर से दबाएँ।',
  depositReady: 'जमा पुष्टि हो गई। टर्मिनल खुल गया है।',
  checkIdBtn: 'ID जाँचें',
  questionBtn: '💬 प्रश्न पूछें',
  giveawayBtn: '🎁 ड्रॉ में शामिल हों',
  sendId: 'Pocket Option ID एक संदेश में भेजें। केवल अंक, बिना स्पेस।',
  idOk: (id) => `ID ${id} पुष्टि हो गया।`,
  idMissing:
    'यह ID पंजीकरण से नहीं मिला।\n\n' +
    'उसी खाते का ID भेजें जो अभी «पंजीकरण करें» से बना है।\n' +
    'ID पुष्टि होने तक चरण 1 खुला रहता है।',
  idBad: 'ID केवल अंकों का होता है। उसे एक संदेश में भेजें।',
  idTaken: 'यह Pocket Option ID किसी और Telegram से जुड़ा है। अपने नए खाते का ID भेजें।',
  giveawayJoined: (total) => `🎁 आप ड्रॉ में हैं।\nप्रतिभागी: ${total}`,
  giveawayAlready: (total) => `🎁 आप पहले से शामिल हैं।\nप्रतिभागी: ${total}`,
  closed: '🔒 पहुँच बंद है। प्रशासक से लिखें या निमंत्रण की प्रतीक्षा करें।',
  instruction: (min) =>
    '📘 *निर्देश*\n\n' +
    '1. «सिग्नल लें» दबाएँ और Mini App खोलें\n' +
    '2. Pocket Option पर पंजीकरण करें\n' +
    `3. जमा करें (न्यूनतम $${min})\n` +
    '4. Mini App में अपना Pocket Option ID लिखें\n' +
    '5. जमा की पुष्टि करें और प्रशासक का इंतज़ार करें\n\n' +
    '⚠️ सिग्नल एक विश्लेषण है, वित्तीय सलाह नहीं।',
  registerLink: '📝 पंजीकरण',
  depositLink: 'जमा करें',
  languageTitle: '🌐 *भाषा*\n\nभाषा चुनें। पंजीकरण और आगे के सभी चरण उसी भाषा में रहेंगे।',
  languageSaved: 'भाषा सहेज ली गई',
  getSignal: '🤖 सिग्नल लें 🤖',
  support: '📲 सहायता ↗️',
  reviews: '⭐ समीक्षाएँ ↗️',
  changeLanguage: '🌐 भाषा बदलें',
  instructionBtn: '📘 निर्देश',
  welcome:
    'वित्तीय बाज़ारों को पढ़ने वाली एल्गोरिदमिक प्रणाली 📊\n\n' +
    'नई पीढ़ी का ट्रेडिंग बॉट, जो बाज़ार पढ़ता है और सांख्यिकीय मॉडल से सिग्नल बनाता है।\n\n' +
    'इसमें है:\n' +
    '• 140+ इंडिकेटर 📈\n' +
    '• कीमत की संरचना और बाज़ार के पैटर्न\n' +
    '• तरलता का एल्गोरिदमिक विश्लेषण\n\n' +
    'बाज़ार:\n' +
    '• 60+ मुद्रा जोड़े 💱\n' +
    '• क्रिप्टो ₿\n' +
    '• Forex 🌍\n' +
    '• धातु और सूचकांक 📊\n\n' +
    'प्रणाली:\n' +
    '• चौबीसों घंटे स्वचालित विश्लेषण\n' +
    '• प्रवेश और निकास के सिग्नल\n' +
    '• जोखिम नियंत्रण\n' +
    '• अनुशासन और सटीकता\n\n' +
    'नीचे एक क्रिया चुनें:',
  alreadyAccess: '✅ आपके पास पहले से पहुँच है!',
  depositPending: '⏳ अनुरोध पहले से जाँच में है। प्रशासक की पुष्टि का इंतज़ार करें।',
  depositSent: '✅ *अनुरोध भेज दिया गया!*\n\nप्रशासक जमा की जाँच करके पहुँच खोलेगा।',
  needId: 'पहले Mini App में अपना Pocket Option ID लिखें।',
  blockedShort: '⛔ पहुँच बंद है।',
};

const all: Record<Lang, BotCopy> = { uk, ru, en, hi };

export function copy(lang: Lang): BotCopy {
  return all[lang];
}

export const LANGUAGE_BUTTONS: { id: Lang; label: string }[] = [
  { id: 'uk', label: '🇺🇦 Українська' },
  { id: 'ru', label: '🇷🇺 Русский' },
  { id: 'en', label: '🇬🇧 English' },
  { id: 'hi', label: '🇮🇳 हिन्दी' },
];

export const WELCOME_PICK =
  '◆  КЛУБ ДАМІРА\n\n' +
  'Оберіть мову. Нею пройде весь шлях:\n' +
  'канал, реєстрація, депозит і термінал.\n\n' +
  '◆  КЛУБ ДАМИРА\n\n' +
  'Выберите язык. На нём пройдёт весь путь:\n' +
  'канал, регистрация, депозит и терминал.\n\n' +
  '◆  DAMIR CLUB\n\n' +
  'Choose a language. The whole path stays in it:\n' +
  'the channel, registration, deposit and terminal.\n\n' +
  '◆  दामिर क्लब\n\n' +
  'भाषा चुनें। पूरा रास्ता उसी में रहेगा:\n' +
  'चैनल, पंजीकरण, जमा और टर्मिनल।';
