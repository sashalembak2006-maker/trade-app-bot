import type { Lang } from './languages.js';

export type BotCopy = {
  short: (name: string) => string;
  about: (name: string) => string;
  serviceDown: string;
  banned: string;
  subscribe: (name: string) => string;
  subscribeMissing: string;
  btnSubscribe: string;
  btnCheck: string;
  language: (name: string) => string;
  approved: string;
  langSaved: string;
  welcome: (name: string) => string;
  btnInstruction: string;
  btnReviews: string;
  btnSupport: string;
  btnLanguage: string;
  btnSignal: string;
  btnOpenApp: string;
  instruction: (min: string) => string;
  btnRegister: string;
  btnDeposit: string;
  accessClosed: string;
  depositAlready: string;
  depositPending: string;
  depositSent: string;
  depositNeedId: string;
  depositHeard: string;
};

const uk: BotCopy = {
  short: (name) => `${name}. Приватний термінал сигналів.`,
  about: (name) =>
    `${name}\nПриватний аналітичний термінал.\n\nАлгоритми читають структуру ціни, ліквідність і понад 140 індикаторів. Сигнали для валют, криптовалют, металів та індексів.\n\nПісля старту — закритий канал і вибір мови. Доступ відкриває адміністратор.`,
  serviceDown: 'Сервіс тимчасово недоступний. Спробуйте /start за кілька секунд.',
  banned: 'Доступ заблоковано.\n\nНапишіть адміністратору, якщо це помилка.',
  subscribe: (name) =>
    `${name}\n\nЗакритий канал — перший крок.\n\nПодайте заявку кнопкою нижче. Її буде прийнято автоматично.\nПотім підтвердьте підписку.`,
  subscribeMissing: 'Підписку ще не видно. Відкрийте канал, подайте заявку і натисніть знову.',
  btnSubscribe: '📢 Канал',
  btnCheck: '🔄 Перевірити підписку',
  language: (name) => `${name}\n\nОберіть мову.\n\nІнтерфейс бота перемкнеться одразу.`,
  approved: 'Заявку прийнято.',
  langSaved: 'Мову збережено',
  welcome: (name) =>
    `${name}\n\nАлгоритмічний термінал для розбору фінансових ринків.\n\nУ роботі:\n· понад 140 індикаторів\n· структура ціни та ліквідність\n· статистичні моделі входу\n\nРинки:\n· валютні пари\n· криптовалюти\n· форекс, метали, індекси\n\nСистема працює цілодобово: сигнал, контроль ризику, дисципліна виконання.\n\nОберіть дію нижче.`,
  btnInstruction: '📘 Інструкція',
  btnReviews: '⭐ Відгуки',
  btnSupport: '📲 Підтримка',
  btnLanguage: '🌐 Мова',
  btnSignal: '🤖 Отримати сигнал',
  btnOpenApp: '📱 Відкрити термінал',
  instruction: (min) =>
    `Інструкція\n\n1. «Отримати сигнал» відкриває термінал\n2. Реєстрація на Pocket Option\n3. Депозит від $${min}\n4. Pocket Option ID у терміналі\n5. Підтвердження депозиту адміністратором\n\nСигнал — аналітичний прогноз, не фінансова порада.`,
  btnRegister: '📝 Реєстрація',
  btnDeposit: '💳 Депозит',
  accessClosed: 'Доступ закритий.\n\nЙого відкриває адміністратор — за запрошенням або після підтвердження депозиту.',
  depositAlready: 'Доступ уже відкритий.',
  depositPending: 'Заявка вже на розгляді. Зачекайте підтвердження адміністратора.',
  depositSent: 'Заявку надіслано.\n\nАдміністратор перевірить депозит і відкриє доступ.',
  depositNeedId: 'Спочатку вкажіть Pocket Option ID у терміналі.',
  depositHeard: '💰 Я поповнив депозит',
};

const ru: BotCopy = {
  short: (name) => `${name}. Частный терминал сигналов.`,
  about: (name) =>
    `${name}\nЧастный аналитический терминал.\n\nАлгоритмы читают структуру цены, ликвидность и более 140 индикаторов. Сигналы для валют, криптовалют, металлов и индексов.\n\nПосле старта — закрытый канал и выбор языка. Доступ открывает администратор.`,
  serviceDown: 'Сервис временно недоступен. Отправьте /start через несколько секунд.',
  banned: 'Доступ заблокирован.\n\nНапишите администратору, если это ошибка.',
  subscribe: (name) =>
    `${name}\n\nЗакрытый канал — первый шаг.\n\nПодайте заявку кнопкой ниже. Она будет принята автоматически.\nЗатем подтвердите подписку.`,
  subscribeMissing: 'Подписка пока не видна. Откройте канал, подайте заявку и нажмите снова.',
  btnSubscribe: '📢 Канал',
  btnCheck: '🔄 Проверить подписку',
  language: (name) => `${name}\n\nВыберите язык.\n\nИнтерфейс бота переключится сразу.`,
  approved: 'Заявка принята.',
  langSaved: 'Язык сохранён',
  welcome: (name) =>
    `${name}\n\nАлгоритмический терминал для разбора финансовых рынков.\n\nВ работе:\n· более 140 индикаторов\n· структура цены и ликвидность\n· статистические модели входа\n\nРынки:\n· валютные пары\n· криптовалюты\n· форекс, металлы, индексы\n\nСистема работает круглосуточно: сигнал, контроль риска, дисциплина исполнения.\n\nВыберите действие ниже.`,
  btnInstruction: '📘 Инструкция',
  btnReviews: '⭐ Отзывы',
  btnSupport: '📲 Поддержка',
  btnLanguage: '🌐 Язык',
  btnSignal: '🤖 Получить сигнал',
  btnOpenApp: '📱 Открыть терминал',
  instruction: (min) =>
    `Инструкция\n\n1. «Получить сигнал» открывает терминал\n2. Регистрация на Pocket Option\n3. Депозит от $${min}\n4. Pocket Option ID в терминале\n5. Подтверждение депозита администратором\n\nСигнал — аналитический прогноз, не финансовая рекомендация.`,
  btnRegister: '📝 Регистрация',
  btnDeposit: '💳 Депозит',
  accessClosed: 'Доступ закрыт.\n\nЕго открывает администратор — по приглашению или после подтверждения депозита.',
  depositAlready: 'Доступ уже открыт.',
  depositPending: 'Заявка уже на рассмотрении. Дождитесь подтверждения администратора.',
  depositSent: 'Заявка отправлена.\n\nАдминистратор проверит депозит и откроет доступ.',
  depositNeedId: 'Сначала укажите Pocket Option ID в терминале.',
  depositHeard: '💰 Я пополнил депозит',
};

const en: BotCopy = {
  short: (name) => `${name}. Private signal terminal.`,
  about: (name) =>
    `${name}\nPrivate analytical terminal.\n\nAlgorithms read price structure, liquidity and 140+ indicators. Signals for currencies, crypto, metals and indices.\n\nAfter Start: a private channel and a language choice. Access is opened by an administrator.`,
  serviceDown: 'The service is temporarily unavailable. Send /start again in a few seconds.',
  banned: 'Access is blocked.\n\nContact an administrator if this is a mistake.',
  subscribe: (name) =>
    `${name}\n\nThe private channel is the first step.\n\nRequest to join with the button below. The request is accepted automatically.\nThen confirm the subscription.`,
  subscribeMissing: 'Subscription is not visible yet. Open the channel, send a request, then tap again.',
  btnSubscribe: '📢 Channel',
  btnCheck: '🔄 Check subscription',
  language: (name) => `${name}\n\nChoose a language.\n\nThe bot interface switches immediately.`,
  approved: 'Request accepted.',
  langSaved: 'Language saved',
  welcome: (name) =>
    `${name}\n\nAn algorithmic terminal for reading financial markets.\n\nIn use:\n· 140+ indicators\n· price structure and liquidity\n· statistical entry models\n\nMarkets:\n· currency pairs\n· crypto\n· forex, metals, indices\n\nThe system runs around the clock: signal, risk control, execution discipline.\n\nChoose an action below.`,
  btnInstruction: '📘 Guide',
  btnReviews: '⭐ Reviews',
  btnSupport: '📲 Support',
  btnLanguage: '🌐 Language',
  btnSignal: '🤖 Get signal',
  btnOpenApp: '📱 Open terminal',
  instruction: (min) =>
    `Guide\n\n1. “Get signal” opens the terminal\n2. Register on Pocket Option\n3. Deposit from $${min}\n4. Pocket Option ID inside the terminal\n5. An administrator confirms the deposit\n\nA signal is an analytical view, not financial advice.`,
  btnRegister: '📝 Register',
  btnDeposit: '💳 Deposit',
  accessClosed: 'Access is closed.\n\nAn administrator opens it by invitation or after the deposit is confirmed.',
  depositAlready: 'Access is already open.',
  depositPending: 'The request is already under review. Wait for an administrator to confirm it.',
  depositSent: 'Request sent.\n\nAn administrator will check the deposit and open access.',
  depositNeedId: 'Enter your Pocket Option ID in the terminal first.',
  depositHeard: '💰 I have deposited',
};

const pl: BotCopy = {
  short: (name) => `${name}. Prywatny terminal sygnałów.`,
  about: (name) =>
    `${name}\nPrywatny terminal analityczny.\n\nAlgorytmy czytają strukturę ceny, płynność i ponad 140 wskaźników. Sygnały dla walut, krypto, metali i indeksów.\n\nPo starcie: zamknięty kanał i wybór języka. Dostęp otwiera administrator.`,
  serviceDown: 'Usługa jest chwilowo niedostępna. Wyślij /start za kilka sekund.',
  banned: 'Dostęp został zablokowany.\n\nNapisz do administratora, jeśli to pomyłka.',
  subscribe: (name) =>
    `${name}\n\nZamknięty kanał to pierwszy krok.\n\nZłóż wniosek przyciskiem poniżej. Zostanie przyjęty automatycznie.\nNastępnie potwierdź subskrypcję.`,
  subscribeMissing: 'Subskrypcji jeszcze nie widać. Otwórz kanał, złóż wniosek i naciśnij ponownie.',
  btnSubscribe: '📢 Kanał',
  btnCheck: '🔄 Sprawdź subskrypcję',
  language: (name) => `${name}\n\nWybierz język.\n\nInterfejs bota przełączy się od razu.`,
  approved: 'Wniosek przyjęty.',
  langSaved: 'Język zapisany',
  welcome: (name) =>
    `${name}\n\nAlgorytmiczny terminal do czytania rynków finansowych.\n\nW pracy:\n· ponad 140 wskaźników\n· struktura ceny i płynność\n· statystyczne modele wejścia\n\nRynki:\n· pary walutowe\n· kryptowaluty\n· forex, metale, indeksy\n\nSystem działa całą dobę: sygnał, kontrola ryzyka, dyscyplina wykonania.\n\nWybierz działanie poniżej.`,
  btnInstruction: '📘 Instrukcja',
  btnReviews: '⭐ Opinie',
  btnSupport: '📲 Wsparcie',
  btnLanguage: '🌐 Język',
  btnSignal: '🤖 Odbierz sygnał',
  btnOpenApp: '📱 Otwórz terminal',
  instruction: (min) =>
    `Instrukcja\n\n1. «Odbierz sygnał» otwiera terminal\n2. Rejestracja na Pocket Option\n3. Depozyt od $${min}\n4. Pocket Option ID w terminalu\n5. Administrator potwierdza depozyt\n\nSygnał to prognoza analityczna, nie porada finansowa.`,
  btnRegister: '📝 Rejestracja',
  btnDeposit: '💳 Depozyt',
  accessClosed: 'Dostęp jest zamknięty.\n\nOtwiera go administrator — zaproszeniem albo po potwierdzeniu depozytu.',
  depositAlready: 'Dostęp jest już otwarty.',
  depositPending: 'Wniosek jest już w trakcie weryfikacji. Poczekaj na potwierdzenie administratora.',
  depositSent: 'Wniosek wysłany.\n\nAdministrator sprawdzi depozyt i otworzy dostęp.',
  depositNeedId: 'Najpierw podaj Pocket Option ID w terminalu.',
  depositHeard: '💰 Wpłaciłem depozyt',
};

const de: BotCopy = {
  short: (name) => `${name}. Privates Signalterminal.`,
  about: (name) =>
    `${name}\nPrivates Analyseterminal.\n\nAlgorithmen lesen Preisstruktur, Liquidität und über 140 Indikatoren. Signale für Währungen, Krypto, Metalle und Indizes.\n\nNach dem Start: privater Kanal und Sprachwahl. Den Zugang öffnet ein Administrator.`,
  serviceDown: 'Der Dienst ist kurz nicht erreichbar. Senden Sie /start in ein paar Sekunden erneut.',
  banned: 'Der Zugang ist gesperrt.\n\nSchreiben Sie einem Administrator, falls das ein Irrtum ist.',
  subscribe: (name) =>
    `${name}\n\nDer private Kanal ist der erste Schritt.\n\nStellen Sie mit der Taste unten einen Aufnahmeantrag. Er wird automatisch angenommen.\nBestätigen Sie danach die Mitgliedschaft.`,
  subscribeMissing: 'Die Mitgliedschaft ist noch nicht sichtbar. Öffnen Sie den Kanal, stellen Sie einen Antrag und tippen Sie erneut.',
  btnSubscribe: '📢 Kanal',
  btnCheck: '🔄 Mitgliedschaft prüfen',
  language: (name) => `${name}\n\nWählen Sie eine Sprache.\n\nDie Oberfläche wechselt sofort.`,
  approved: 'Antrag angenommen.',
  langSaved: 'Sprache gespeichert',
  welcome: (name) =>
    `${name}\n\nAlgorithmisches Terminal für Finanzmärkte.\n\nIm Einsatz:\n· über 140 Indikatoren\n· Preisstruktur und Liquidität\n· statistische Einstiegsmodelle\n\nMärkte:\n· Währungspaare\n· Krypto\n· Forex, Metalle, Indizes\n\nDas System läuft rund um die Uhr: Signal, Risikokontrolle, Ausführungsdisziplin.\n\nWählen Sie unten eine Aktion.`,
  btnInstruction: '📘 Anleitung',
  btnReviews: '⭐ Stimmen',
  btnSupport: '📲 Support',
  btnLanguage: '🌐 Sprache',
  btnSignal: '🤖 Signal holen',
  btnOpenApp: '📱 Terminal öffnen',
  instruction: (min) =>
    `Anleitung\n\n1. «Signal holen» öffnet das Terminal\n2. Registrierung bei Pocket Option\n3. Einzahlung ab $${min}\n4. Pocket Option ID im Terminal\n5. Ein Administrator bestätigt die Einzahlung\n\nEin Signal ist eine analytische Einschätzung, keine Finanzberatung.`,
  btnRegister: '📝 Registrieren',
  btnDeposit: '💳 Einzahlung',
  accessClosed: 'Der Zugang ist geschlossen.\n\nEin Administrator öffnet ihn auf Einladung oder nach bestätigter Einzahlung.',
  depositAlready: 'Der Zugang ist bereits offen.',
  depositPending: 'Der Antrag wird bereits geprüft. Warten Sie auf die Bestätigung eines Administrators.',
  depositSent: 'Antrag gesendet.\n\nEin Administrator prüft die Einzahlung und öffnet den Zugang.',
  depositNeedId: 'Tragen Sie zuerst die Pocket Option ID im Terminal ein.',
  depositHeard: '💰 Ich habe eingezahlt',
};

const es: BotCopy = {
  short: (name) => `${name}. Terminal privado de señales.`,
  about: (name) =>
    `${name}\nTerminal analítico privado.\n\nLos algoritmos leen la estructura del precio, la liquidez y más de 140 indicadores. Señales para divisas, cripto, metales e índices.\n\nDespués de Start: canal privado y elección de idioma. El acceso lo abre un administrador.`,
  serviceDown: 'El servicio no está disponible un momento. Envía /start de nuevo en unos segundos.',
  banned: 'El acceso está bloqueado.\n\nEscribe al administrador si se trata de un error.',
  subscribe: (name) =>
    `${name}\n\nEl canal privado es el primer paso.\n\nSolicita entrar con el botón de abajo. La solicitud se acepta automáticamente.\nDespués confirma la suscripción.`,
  subscribeMissing: 'Aún no se ve la suscripción. Abre el canal, envía la solicitud y pulsa de nuevo.',
  btnSubscribe: '📢 Canal',
  btnCheck: '🔄 Comprobar suscripción',
  language: (name) => `${name}\n\nElige un idioma.\n\nLa interfaz del bot cambia al momento.`,
  approved: 'Solicitud aceptada.',
  langSaved: 'Idioma guardado',
  welcome: (name) =>
    `${name}\n\nTerminal algorítmico para leer los mercados financieros.\n\nEn uso:\n· más de 140 indicadores\n· estructura del precio y liquidez\n· modelos estadísticos de entrada\n\nMercados:\n· pares de divisas\n· cripto\n· forex, metales, índices\n\nEl sistema trabaja todo el día: señal, control del riesgo, disciplina de ejecución.\n\nElige una acción abajo.`,
  btnInstruction: '📘 Guía',
  btnReviews: '⭐ Reseñas',
  btnSupport: '📲 Soporte',
  btnLanguage: '🌐 Idioma',
  btnSignal: '🤖 Obtener señal',
  btnOpenApp: '📱 Abrir terminal',
  instruction: (min) =>
    `Guía\n\n1. «Obtener señal» abre el terminal\n2. Registro en Pocket Option\n3. Depósito desde $${min}\n4. Pocket Option ID dentro del terminal\n5. Un administrador confirma el depósito\n\nUna señal es una lectura analítica, no un consejo financiero.`,
  btnRegister: '📝 Registro',
  btnDeposit: '💳 Depósito',
  accessClosed: 'El acceso está cerrado.\n\nLo abre un administrador, por invitación o tras confirmar el depósito.',
  depositAlready: 'El acceso ya está abierto.',
  depositPending: 'La solicitud ya está en revisión. Espera la confirmación de un administrador.',
  depositSent: 'Solicitud enviada.\n\nUn administrador revisará el depósito y abrirá el acceso.',
  depositNeedId: 'Indica primero el Pocket Option ID en el terminal.',
  depositHeard: '💰 Ya deposité',
};

const pt: BotCopy = {
  short: (name) => `${name}. Terminal privado de sinais.`,
  about: (name) =>
    `${name}\nTerminal analítico privado.\n\nOs algoritmos leem a estrutura do preço, a liquidez e mais de 140 indicadores. Sinais para moedas, cripto, metais e índices.\n\nDepois do Start: canal privado e escolha do idioma. O acesso é aberto por um administrador.`,
  serviceDown: 'O serviço está indisponível por um momento. Envie /start de novo em alguns segundos.',
  banned: 'O acesso está bloqueado.\n\nFale com um administrador se isto for um engano.',
  subscribe: (name) =>
    `${name}\n\nO canal privado é o primeiro passo.\n\nPeça entrada no botão abaixo. O pedido é aceite automaticamente.\nDepois confirme a subscrição.`,
  subscribeMissing: 'A subscrição ainda não aparece. Abra o canal, envie o pedido e toque de novo.',
  btnSubscribe: '📢 Canal',
  btnCheck: '🔄 Verificar subscrição',
  language: (name) => `${name}\n\nEscolha o idioma.\n\nA interface do bot muda na hora.`,
  approved: 'Pedido aceite.',
  langSaved: 'Idioma guardado',
  welcome: (name) =>
    `${name}\n\nTerminal algorítmico para ler os mercados financeiros.\n\nEm uso:\n· mais de 140 indicadores\n· estrutura do preço e liquidez\n· modelos estatísticos de entrada\n\nMercados:\n· pares de moedas\n· cripto\n· forex, metais, índices\n\nO sistema trabalha o dia inteiro: sinal, controlo de risco, disciplina de execução.\n\nEscolha uma ação abaixo.`,
  btnInstruction: '📘 Guia',
  btnReviews: '⭐ Avaliações',
  btnSupport: '📲 Suporte',
  btnLanguage: '🌐 Idioma',
  btnSignal: '🤖 Obter sinal',
  btnOpenApp: '📱 Abrir terminal',
  instruction: (min) =>
    `Guia\n\n1. «Obter sinal» abre o terminal\n2. Registo na Pocket Option\n3. Depósito a partir de $${min}\n4. Pocket Option ID no terminal\n5. Um administrador confirma o depósito\n\nUm sinal é uma leitura analítica, não um conselho financeiro.`,
  btnRegister: '📝 Registo',
  btnDeposit: '💳 Depósito',
  accessClosed: 'O acesso está fechado.\n\nUm administrador abre-o por convite ou depois de confirmar o depósito.',
  depositAlready: 'O acesso já está aberto.',
  depositPending: 'O pedido já está em análise. Aguarde a confirmação de um administrador.',
  depositSent: 'Pedido enviado.\n\nUm administrador vai verificar o depósito e abrir o acesso.',
  depositNeedId: 'Indique primeiro o Pocket Option ID no terminal.',
  depositHeard: '💰 Já depositei',
};

const tr: BotCopy = {
  short: (name) => `${name}. Özel sinyal terminali.`,
  about: (name) =>
    `${name}\nÖzel analitik terminal.\n\nAlgoritmalar fiyat yapısını, likiditeyi ve 140’tan fazla göstergeyi okur. Sinyaller döviz, kripto, metal ve endeksler içindir.\n\nStart’tan sonra: kapalı kanal ve dil seçimi. Erişimi yönetici açar.`,
  serviceDown: 'Servis kısa süre kullanılamıyor. Birkaç saniye sonra /start gönderin.',
  banned: 'Erişim kapatıldı.\n\nBu bir hataysa yöneticiye yazın.',
  subscribe: (name) =>
    `${name}\n\nKapalı kanal ilk adımdır.\n\nAşağıdaki düğmeyle katılma isteği gönderin. İstek otomatik kabul edilir.\nArdından aboneliği doğrulayın.`,
  subscribeMissing: 'Abonelik henüz görünmüyor. Kanalı açın, istek gönderin ve yeniden dokunun.',
  btnSubscribe: '📢 Kanal',
  btnCheck: '🔄 Aboneliği kontrol et',
  language: (name) => `${name}\n\nDil seçin.\n\nBot arayüzü hemen değişir.`,
  approved: 'İstek kabul edildi.',
  langSaved: 'Dil kaydedildi',
  welcome: (name) =>
    `${name}\n\nFinansal piyasaları okumak için algoritmik terminal.\n\nKullanılanlar:\n· 140’tan fazla gösterge\n· fiyat yapısı ve likidite\n· istatistiksel giriş modelleri\n\nPiyasalar:\n· döviz çiftleri\n· kripto\n· forex, metaller, endeksler\n\nSistem gün boyu çalışır: sinyal, risk kontrolü, işlem disiplini.\n\nAşağıdan bir işlem seçin.`,
  btnInstruction: '📘 Rehber',
  btnReviews: '⭐ Yorumlar',
  btnSupport: '📲 Destek',
  btnLanguage: '🌐 Dil',
  btnSignal: '🤖 Sinyal al',
  btnOpenApp: '📱 Terminali aç',
  instruction: (min) =>
    `Rehber\n\n1. «Sinyal al» terminali açar\n2. Pocket Option kaydı\n3. $${min} ve üzeri yatırım\n4. Terminalde Pocket Option ID\n5. Yönetici yatırımı onaylar\n\nSinyal analitik bir bakıştır, finansal tavsiye değildir.`,
  btnRegister: '📝 Kayıt',
  btnDeposit: '💳 Yatırım',
  accessClosed: 'Erişim kapalı.\n\nYönetici davetle ya da yatırım onayından sonra açar.',
  depositAlready: 'Erişim zaten açık.',
  depositPending: 'Başvuru zaten inceleniyor. Yöneticinin onayını bekleyin.',
  depositSent: 'Başvuru gönderildi.\n\nYönetici yatırımı kontrol edip erişimi açacak.',
  depositNeedId: 'Önce terminalde Pocket Option ID girin.',
  depositHeard: '💰 Yatırdım',
};

const fr: BotCopy = {
  short: (name) => `${name}. Terminal privé de signaux.`,
  about: (name) =>
    `${name}\nTerminal analytique privé.\n\nLes algorithmes lisent la structure du prix, la liquidité et plus de 140 indicateurs. Signaux pour devises, crypto, métaux et indices.\n\nAprès Start : canal privé et choix de la langue. L’accès est ouvert par un administrateur.`,
  serviceDown: 'Le service est momentanément indisponible. Renvoyez /start dans quelques secondes.',
  banned: 'L’accès est bloqué.\n\nÉcrivez à un administrateur s’il s’agit d’une erreur.',
  subscribe: (name) =>
    `${name}\n\nLe canal privé est la première étape.\n\nDemandez à rejoindre avec le bouton ci-dessous. La demande est acceptée automatiquement.\nConfirmez ensuite l’abonnement.`,
  subscribeMissing: 'L’abonnement n’est pas encore visible. Ouvrez le canal, envoyez la demande, puis appuyez à nouveau.',
  btnSubscribe: '📢 Canal',
  btnCheck: '🔄 Vérifier l’abonnement',
  language: (name) => `${name}\n\nChoisissez la langue.\n\nL’interface du bot change tout de suite.`,
  approved: 'Demande acceptée.',
  langSaved: 'Langue enregistrée',
  welcome: (name) =>
    `${name}\n\nTerminal algorithmique pour lire les marchés financiers.\n\nAu travail :\n· plus de 140 indicateurs\n· structure du prix et liquidité\n· modèles statistiques d’entrée\n\nMarchés :\n· paires de devises\n· crypto\n· forex, métaux, indices\n\nLe système tourne en continu : signal, contrôle du risque, discipline d’exécution.\n\nChoisissez une action ci-dessous.`,
  btnInstruction: '📘 Guide',
  btnReviews: '⭐ Avis',
  btnSupport: '📲 Support',
  btnLanguage: '🌐 Langue',
  btnSignal: '🤖 Obtenir un signal',
  btnOpenApp: '📱 Ouvrir le terminal',
  instruction: (min) =>
    `Guide\n\n1. « Obtenir un signal » ouvre le terminal\n2. Inscription sur Pocket Option\n3. Dépôt à partir de $${min}\n4. Pocket Option ID dans le terminal\n5. Un administrateur confirme le dépôt\n\nUn signal est une lecture analytique, pas un conseil financier.`,
  btnRegister: '📝 Inscription',
  btnDeposit: '💳 Dépôt',
  accessClosed: 'L’accès est fermé.\n\nUn administrateur l’ouvre sur invitation ou après confirmation du dépôt.',
  depositAlready: 'L’accès est déjà ouvert.',
  depositPending: 'La demande est déjà en cours de vérification. Attendez la confirmation d’un administrateur.',
  depositSent: 'Demande envoyée.\n\nUn administrateur vérifiera le dépôt et ouvrira l’accès.',
  depositNeedId: 'Indiquez d’abord le Pocket Option ID dans le terminal.',
  depositHeard: '💰 J’ai déposé',
};

const it: BotCopy = {
  short: (name) => `${name}. Terminale privato di segnali.`,
  about: (name) =>
    `${name}\nTerminale analitico privato.\n\nGli algoritmi leggono la struttura del prezzo, la liquidità e oltre 140 indicatori. Segnali per valute, crypto, metalli e indici.\n\nDopo Start: canale privato e scelta della lingua. L’accesso lo apre un amministratore.`,
  serviceDown: 'Il servizio è momentaneamente non disponibile. Invia di nuovo /start tra qualche secondo.',
  banned: 'L’accesso è bloccato.\n\nScrivi a un amministratore se si tratta di un errore.',
  subscribe: (name) =>
    `${name}\n\nIl canale privato è il primo passo.\n\nInvia la richiesta con il pulsante sotto. Viene accettata in automatico.\nPoi conferma l’iscrizione.`,
  subscribeMissing: 'L’iscrizione non è ancora visibile. Apri il canale, invia la richiesta e tocca di nuovo.',
  btnSubscribe: '📢 Canale',
  btnCheck: '🔄 Controlla iscrizione',
  language: (name) => `${name}\n\nScegli la lingua.\n\nL’interfaccia del bot cambia subito.`,
  approved: 'Richiesta accettata.',
  langSaved: 'Lingua salvata',
  welcome: (name) =>
    `${name}\n\nTerminale algoritmico per leggere i mercati finanziari.\n\nIn uso:\n· oltre 140 indicatori\n· struttura del prezzo e liquidità\n· modelli statistici di ingresso\n\nMercati:\n· coppie di valute\n· crypto\n· forex, metalli, indici\n\nIl sistema lavora tutto il giorno: segnale, controllo del rischio, disciplina di esecuzione.\n\nScegli un’azione sotto.`,
  btnInstruction: '📘 Guida',
  btnReviews: '⭐ Recensioni',
  btnSupport: '📲 Supporto',
  btnLanguage: '🌐 Lingua',
  btnSignal: '🤖 Ottieni segnale',
  btnOpenApp: '📱 Apri terminale',
  instruction: (min) =>
    `Guida\n\n1. «Ottieni segnale» apre il terminale\n2. Registrazione su Pocket Option\n3. Deposito da $${min}\n4. Pocket Option ID nel terminale\n5. Un amministratore conferma il deposito\n\nUn segnale è una lettura analitica, non un consiglio finanziario.`,
  btnRegister: '📝 Registrazione',
  btnDeposit: '💳 Deposito',
  accessClosed: 'L’accesso è chiuso.\n\nLo apre un amministratore, su invito o dopo la conferma del deposito.',
  depositAlready: 'L’accesso è già aperto.',
  depositPending: 'La richiesta è già in verifica. Attendi la conferma di un amministratore.',
  depositSent: 'Richiesta inviata.\n\nUn amministratore controllerà il deposito e aprirà l’accesso.',
  depositNeedId: 'Inserisci prima il Pocket Option ID nel terminale.',
  depositHeard: '💰 Ho depositato',
};

export const copy: Record<Lang, BotCopy> = {
  uk,
  ru,
  en,
  pl,
  de,
  es,
  pt,
  tr,
  fr,
  it,
};
