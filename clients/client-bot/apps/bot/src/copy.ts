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
    '📢 *Підпишіться на канал*\n\n' +
    'Щоб продовжити, потрібна підписка на канал клубу.\n' +
    'Якщо канал попросить заявку, її буде прийнято автоматично.\n\n' +
    'Після підписки натисніть «Перевірити підписку».',
  subscribeBtn: '📢 Підписатися на канал',
  checkBtn: '🔄 Перевірити підписку',
  notSubscribed: '❌ Підписку не знайдено. Підпишіться на канал і спробуйте знову.',
  subscribed: '✅ Підписку підтверджено',
  joinAccepted: '✅ Заявку прийнято.\n\nНатисни «Перевірити підписку», щоб відкрити крок 1.',
  registration:
    'Крок 1 · Реєстрація\n\n' +
    'Відео вище показує, як створити акаунт на Pocket Option.\n\n' +
    '1. Натисни «Реєстрація»\n' +
    '2. Вкажи пошту і пароль\n' +
    '3. Постав галочку угоди і натисни Sign Up\n' +
    '4. Підтвердь валюту акаунта і зайди в термінал\n\n' +
    'Коли акаунт готовий, натисни «Я зареєструвався» і вкажи свій Pocket Option ID.',
  registerBtn: '📝 Реєстрація',
  registeredBtn: '✅ Я зареєструвався',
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
  depositLink: '💳 Поповнити депозит',
  languageTitle: '🌐 *Мова*\n\nОберіть мову. Далі реєстрація і всі кроки будуть цією мовою.',
  languageSaved: 'Мову збережено',
  getSignal: '🤖 Отримати сигнал 🤖',
  support: '📲 Підтримка ↗️',
  reviews: '⭐ Відгуки ↗️',
  changeLanguage: '🌐 Змінити мову',
  instructionBtn: '📘 Інструкція',
  welcome:
    'Клуб Даміра\n' +
    'Алгоритмічна система аналізу фінансових ринків.\n\n' +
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
    '📢 *Подпишитесь на канал*\n\n' +
    'Чтобы продолжить, нужна подписка на канал клуба.\n' +
    'Если канал попросит заявку, её примут автоматически.\n\n' +
    'После подписки нажмите «Проверить подписку».',
  subscribeBtn: '📢 Подписаться на канал',
  checkBtn: '🔄 Проверить подписку',
  notSubscribed: '❌ Подписка не найдена. Подпишитесь на канал и попробуйте снова.',
  subscribed: '✅ Подписка подтверждена',
  joinAccepted: '✅ Заявку приняли.\n\nНажми «Проверить подписку», чтобы открыть шаг 1.',
  registration:
    'Шаг 1 · Регистрация\n\n' +
    'Видео выше показывает, как создать аккаунт на Pocket Option.\n\n' +
    '1. Нажми «Регистрация»\n' +
    '2. Укажи почту и пароль\n' +
    '3. Поставь галочку соглашения и нажми Sign Up\n' +
    '4. Подтверди валюту аккаунта и зайди в терминал\n\n' +
    'Когда аккаунт готов, нажми «Я зарегистрировался» и укажи свой Pocket Option ID.',
  registerBtn: '📝 Регистрация',
  registeredBtn: '✅ Я зарегистрировался',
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
  depositLink: '💳 Пополнить депозит',
  languageTitle: '🌐 *Язык*\n\nВыберите язык. Дальше регистрация и все шаги будут на нём.',
  languageSaved: 'Язык сохранён',
  getSignal: '🤖 Получить сигнал 🤖',
  support: '📲 Поддержка ↗️',
  reviews: '⭐ Отзывы ↗️',
  changeLanguage: '🌐 Сменить язык',
  instructionBtn: '📘 Инструкция',
  welcome: 'Клуб Дамира\nАлгоритмическая система анализа финансовых рынков.\n\nВыберите действие ниже:',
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
    '📢 *Subscribe to the channel*\n\n' +
    'To continue, subscribe to the club channel.\n' +
    'If the channel asks for a request, it is accepted automatically.\n\n' +
    'After you subscribe, tap “Check subscription”.',
  subscribeBtn: '📢 Subscribe to the channel',
  checkBtn: '🔄 Check subscription',
  notSubscribed: '❌ Subscription not found. Subscribe to the channel and try again.',
  subscribed: '✅ Subscription confirmed',
  joinAccepted: '✅ Your request was accepted.\n\nTap “Check subscription” to open step 1.',
  registration:
    'Step 1 · Registration\n\n' +
    'The video above shows how to create a Pocket Option account.\n\n' +
    '1. Tap “Registration”\n' +
    '2. Enter your email and password\n' +
    '3. Accept the agreement and tap Sign Up\n' +
    '4. Confirm the account currency and open the terminal\n\n' +
    'When the account is ready, tap “I have registered” and enter your Pocket Option ID.',
  registerBtn: '📝 Registration',
  registeredBtn: '✅ I have registered',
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
  depositLink: '💳 Make a deposit',
  languageTitle: '🌐 *Language*\n\nChoose a language. Registration and every next step stay in that language.',
  languageSaved: 'Language saved',
  getSignal: '🤖 Get a signal 🤖',
  support: '📲 Support ↗️',
  reviews: '⭐ Reviews ↗️',
  changeLanguage: '🌐 Change language',
  instructionBtn: '📘 Instructions',
  welcome: 'Damir Club\nAn algorithmic system for reading the financial markets.\n\nChoose an action below:',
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
    '📢 *चैनल को सब्सक्राइब करें*\n\n' +
    'आगे बढ़ने के लिए क्लब चैनल की सदस्यता ज़रूरी है।\n' +
    'अगर चैनल अनुरोध माँगे, तो उसे अपने आप स्वीकार कर लिया जाएगा।\n\n' +
    'सब्सक्राइब करने के बाद «सदस्यता जाँचें» दबाएँ।',
  subscribeBtn: '📢 चैनल सब्सक्राइब करें',
  checkBtn: '🔄 सदस्यता जाँचें',
  notSubscribed: '❌ सदस्यता नहीं मिली। चैनल सब्सक्राइब करके फिर कोशिश करें।',
  subscribed: '✅ सदस्यता पुष्टि हो गई',
  joinAccepted: '✅ आपका अनुरोध स्वीकार हो गया।\n\nचरण 1 खोलने के लिए «सदस्यता जाँचें» दबाएँ।',
  registration:
    'चरण 1 · पंजीकरण\n\n' +
    'ऊपर का वीडियो Pocket Option खाता बनाना दिखाता है।\n\n' +
    '1. «पंजीकरण» दबाएँ\n' +
    '2. ईमेल और पासवर्ड लिखें\n' +
    '3. समझौते पर निशान लगाएँ और Sign Up दबाएँ\n' +
    '4. खाते की मुद्रा पुष्टि करें और टर्मिनल खोलें\n\n' +
    'खाता तैयार हो तो «मैंने पंजीकरण कर लिया» दबाएँ और अपना Pocket Option ID लिखें।',
  registerBtn: '📝 पंजीकरण',
  registeredBtn: '✅ मैंने पंजीकरण कर लिया',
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
  depositLink: '💳 जमा करें',
  languageTitle: '🌐 *भाषा*\n\nभाषा चुनें। पंजीकरण और आगे के सभी चरण उसी भाषा में रहेंगे।',
  languageSaved: 'भाषा सहेज ली गई',
  getSignal: '🤖 सिग्नल लें 🤖',
  support: '📲 सहायता ↗️',
  reviews: '⭐ समीक्षाएँ ↗️',
  changeLanguage: '🌐 भाषा बदलें',
  instructionBtn: '📘 निर्देश',
  welcome: 'दामिर क्लब\nवित्तीय बाज़ारों को पढ़ने वाली एल्गोरिदमिक प्रणाली।\n\nनीचे एक क्रिया चुनें:',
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
  'Клуб Даміра\n\n' +
  'Оберіть мову. Реєстрація і всі наступні кроки будуть цією мовою.\n\n' +
  'Выберите язык. Регистрация и все следующие шаги будут на нём.\n\n' +
  'Choose a language. Registration and every next step stay in that language.\n\n' +
  'भाषा चुनें। पंजीकरण और आगे के सभी चरण उसी भाषा में रहेंगे।';
