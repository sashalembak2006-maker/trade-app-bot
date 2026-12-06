import type { Language } from '../types';
import type { AcademyLesson } from '../services/academy';

export interface LessonQuiz {
  q: string;
  options: [string, string, string];
  answer: 0 | 1 | 2;
}

interface LessonPack {
  kicker: string;
  title: string;
  blocks: { title: string; text: string }[];
  quiz: LessonQuiz[];
}

const packs: Record<string, Record<'uk' | 'en' | 'ru', LessonPack>> = {
  pocket: {
    uk: {
      kicker: 'Урок 1',
      title: 'Що таке Pocket Option',
      blocks: [],
      quiz: [
        {
          q: 'Що ти обираєш у Pocket Option?',
          options: ['Купівлю самого євро або золота', 'Чи буде ціна вище чи нижче до кінця часу', 'Частку компанії на біржі'],
          answer: 1,
        },
        {
          q: 'Що вирішує результат угоди?',
          options: ['Увесь шлях ціни всередині часу', 'Лише бік ціни на момент закінчення', 'Обсяг торгів за день'],
          answer: 1,
        },
      ],
    },
    en: {
      kicker: 'Lesson 1',
      title: 'What Pocket Option is',
      blocks: [
        { title: 'You are not buying the asset', text: 'Pocket Option is a binary-options terminal. You do not buy euros or gold. You choose whether the price on the screen will be higher or lower at a fixed time.' },
        { title: 'How a trade closes', text: 'If the price is on the side you chose when time ends, the broker pays the percentage that was shown before entry. If not, that trade’s stake is lost. The path of the price in between does not count.' },
        { title: 'Why the club asks for a screenshot', text: 'The club reads the trade direction from the candles on the photo. The number beside it is a market reference for that pair and moves only a little. The photo itself is not shown in the result.' },
      ],
      quiz: [
        { q: 'What do you choose on Pocket Option?', options: ['Buying the euro or gold itself', 'Whether price will be higher or lower when time ends', 'A share of a company'], answer: 1 },
        { q: 'What decides the trade result?', options: ['The whole path of the price during the time', 'Only the side of the price when time ends', 'The day’s trading volume'], answer: 1 },
      ],
    },
    ru: {
      kicker: 'Урок 1',
      title: 'Что такое Pocket Option',
      blocks: [
        { title: 'Это не покупка актива', text: 'Pocket Option — терминал бинарных опционов. Ты не покупаешь евро или золото. Ты выбираешь, будет ли цена на экране выше или ниже к фиксированному времени.' },
        { title: 'Как закрывается сделка', text: 'Если в конце времени цена на той стороне, которую ты выбрал, брокер платит процент, который был виден до входа. Если нет — сумма этой сделки списывается. Промежуточный путь цены не считается.' },
        { title: 'Зачем клубу скриншот', text: 'Направление сделки клуб читает по свечам на фото. Цифра рядом — ориентир рынка по этой паре, она чуть-чуть двигается. Сам снимок в результате не показывается.' },
      ],
      quiz: [
        { q: 'Что ты выбираешь в Pocket Option?', options: ['Покупку самих евро или золота', 'Будет ли цена выше или ниже к концу времени', 'Долю компании на бирже'], answer: 1 },
        { q: 'Что решает результат сделки?', options: ['Весь путь цены внутри времени', 'Только сторона цены в момент окончания', 'Объём торгов за день'], answer: 1 },
      ],
    },
  },
  otc: {
    uk: {
      kicker: 'Урок 2',
      title: 'Що таке OTC пари',
      blocks: [],
      quiz: [
        { q: 'Що означає напис EUR/USD OTC?', options: ['Тік біржі CME', 'Пару термінала брокера, не біржовий стакан', 'Банківський переказ'], answer: 1 },
        { q: 'Чи можна перенести угоду «на око» в інше вікно?', options: ['Так, графік завжди той самий', 'Ні: інша секунда, таймфрейм або брокер — інша картина', 'Лише в понеділок'], answer: 1 },
      ],
    },
    en: {
      kicker: 'Lesson 2',
      title: 'What OTC pairs are',
      blocks: [
        { title: 'Outside the exchange', text: 'OTC means over the counter: the trade is with the broker, not through an exchange book. The label EUR/USD OTC is a terminal pair, not a tick from CME or EBS.' },
        { title: 'When it is on the screen', text: 'These pairs stay in the terminal when the interbank market is closed, and they trade separately even during working hours. The broker’s model can draw the candles. Looking like an exchange chart does not make them an exchange chart.' },
        { title: 'What follows from that', text: 'A club signal reads the candles of this exact photo. Another second, another timeframe or another broker gives another picture. Do not carry the trade “by eye” into another window.' },
      ],
      quiz: [
        { q: 'What does EUR/USD OTC mean?', options: ['A CME exchange tick', 'A broker terminal pair, not an exchange book', 'A bank transfer'], answer: 1 },
        { q: 'Can you copy the trade by eye into another window?', options: ['Yes, the chart is always the same', 'No: another second, timeframe or broker is a different picture', 'Only on Monday'], answer: 1 },
      ],
    },
    ru: {
      kicker: 'Урок 2',
      title: 'Что такое OTC пары',
      blocks: [
        { title: 'Вне биржи', text: 'OTC значит over the counter: сделка идёт с брокером, а не через биржевой стакан. Надпись EUR/USD OTC — это пара терминала, не тик биржи CME или EBS.' },
        { title: 'Когда она на экране', text: 'Такие пары остаются в терминале, когда межбанк закрыт, и торгуются отдельно даже в рабочие часы. Свечи может рисовать модель брокера. Сходство с биржевым графиком не делает их биржевыми.' },
        { title: 'Что из этого следует', text: 'Сигнал клуба читает свечи именно этого снимка. Другая секунда, другой таймфрейм или другой брокер дают другую картину. Переносить сделку «на глаз» в другое окно не стоит.' },
      ],
      quiz: [
        { q: 'Что означает надпись EUR/USD OTC?', options: ['Тик биржи CME', 'Пару терминала брокера, не биржевой стакан', 'Банковский перевод'], answer: 1 },
        { q: 'Можно ли перенести сделку «на глаз» в другое окно?', options: ['Да, график всегда один и тот же', 'Нет: другая секунда, таймфрейм или брокер — другая картина', 'Только в понедельник'], answer: 1 },
      ],
    },
  },
  risk: {
    uk: {
      kicker: 'Урок 3',
      title: 'Ризик-менеджмент',
      blocks: [],
      quiz: [
        { q: 'Яка робоча перша ставка серії?', options: ['Близько 1–2% депозиту', 'Десять відсотків депозиту', 'Половина депозиту'], answer: 0 },
        { q: 'Три мінуси поспіль — це привід…', options: ['Підняти суму наступної ставки', 'Зупинитись, а не збільшувати суму', 'Відкрити одразу десять угод'], answer: 1 },
      ],
    },
    en: {
      kicker: 'Lesson 3',
      title: 'Risk management',
      blocks: [
        { title: 'Count the series, not one candle', text: 'In a binary option one trade either pays a fixed percentage or takes the whole stake. Risk is the share of the deposit for the whole series, including coverage trades.' },
        { title: 'A working limit', text: 'The first stake of a series is about 1–2% of the deposit. Ten percent on the first entry leaves too little room if you have to trade again. Money you cannot afford to lose does not go into the terminal.' },
        { title: 'Signal strength', text: 'The card shows only 60, 65, 72 or 78. That is how well the factors on the photo agree, not a promise of payout. Three losses in a row are a reason to stop, not to raise the size.' },
      ],
      quiz: [
        { q: 'What is a working first stake for a series?', options: ['About 1–2% of the deposit', 'Ten percent of the deposit', 'Half of the deposit'], answer: 0 },
        { q: 'Three losses in a row are a reason to…', options: ['Raise the next stake', 'Stop, rather than increase the size', 'Open ten trades at once'], answer: 1 },
      ],
    },
    ru: {
      kicker: 'Урок 3',
      title: 'Риск-менеджмент',
      blocks: [
        { title: 'Считай серию, не одну свечу', text: 'В бинарном опционе одна сделка либо платит фиксированный процент, либо забирает ставку целиком. Риск — это часть депозита на всю серию, вместе с перекрытиями.' },
        { title: 'Рабочая граница', text: 'Первая ставка серии — около 1–2% депозита. Десять процентов на первый вход оставляют мало места, если придётся ставить дальше. Деньги, которые нельзя потерять, в терминал не кладут.' },
        { title: 'Сила сигнала', text: 'На карточке сила только 60, 65, 72 или 78. Это согласие факторов на снимке, не обещание выплаты. Три минуса подряд — повод остановиться, а не поднять сумму.' },
      ],
      quiz: [
        { q: 'Какая рабочая первая ставка серии?', options: ['Около 1–2% депозита', 'Десять процентов депозита', 'Половина депозита'], answer: 0 },
        { q: 'Три минуса подряд — это повод…', options: ['Поднять сумму следующей ставки', 'Остановиться, а не увеличивать сумму', 'Открыть сразу десять сделок'], answer: 1 },
      ],
    },
  },
  cover: {
    uk: {
      kicker: 'Урок 4',
      title: 'Як працює перекриття',
      blocks: [],
      quiz: [
        { q: 'Перекриття — це…', options: ['Завжди угода в протилежний бік', 'Нова угода за правими свічками того ж знімка, з більшою сумою', 'Нова валютна пара'], answer: 1 },
        { q: 'Скільки перших ставок забирають чотири мінуси поспіль при сумах 1, 2, 4 і 8?', options: ['4', '15', '2'], answer: 1 },
      ],
    },
    en: {
      kicker: 'Lesson 4',
      title: 'How coverage works',
      blocks: [
        { title: 'What it is for', text: 'Coverage is the next trade on the same screenshot with a larger stake. The side is read again from the candles on the right: if that edge has turned, the direction changes. One win has to cover the earlier losses of the series.' },
        { title: 'The chain in the club', text: 'After the timer there is “Trade hit” and “Coverage 1”, then 2 and 3. After the third one you record a win or a loss. A new photo is not required: the club keeps the same image.' },
        { title: 'The cost of being wrong', text: 'The sizes go 1, 2, 4 and 8. Four losses in a row take 15 first stakes. Coverage only makes sense from a small entry. If the fourth size does not fit in the deposit, do not start the series.' },
      ],
      quiz: [
        { q: 'Coverage is…', options: ['Always a trade in the opposite direction', 'A new trade from the right-hand candles of the same screenshot, with a larger stake', 'A new currency pair'], answer: 1 },
        { q: 'How many first stakes do four losses take at sizes 1, 2, 4 and 8?', options: ['4', '15', '2'], answer: 1 },
      ],
    },
    ru: {
      kicker: 'Урок 4',
      title: 'Как работает перекрытие',
      blocks: [
        { title: 'Зачем оно', text: 'Перекрытие — следующая сделка с большей суммой по тому же снимку. Направление заново читается по правым свечам: если край графика развернулся, сторона меняется. Один плюс должен перекрыть предыдущие минусы серии.' },
        { title: 'Цепочка в клубе', text: 'После таймера есть «Сделка зашла» и «Перекрытие 1», дальше 2 и 3. После третьего остаётся зафиксировать плюс или минус. Новое фото не нужно: клуб оставляет тот же снимок.' },
        { title: 'Цена ошибки', text: 'Суммы идут как 1, 2, 4 и 8. Четыре минуса подряд забирают 15 первых ставок. Поэтому перекрытие имеет смысл только от маленького входа. Если четвёртая сумма не помещается в депозит, серию не начинают.' },
      ],
      quiz: [
        { q: 'Перекрытие — это…', options: ['Всегда сделка в противоположную сторону', 'Новая сделка по правым свечам того же снимка, с большей суммой', 'Новая валютная пара'], answer: 1 },
        { q: 'Сколько первых ставок забирают четыре минуса подряд при суммах 1, 2, 4 и 8?', options: ['4', '15', '2'], answer: 1 },
      ],
    },
  },
  signal: {
    uk: {
      kicker: 'Урок 5',
      title: 'Як читати сигнал клубу',
      blocks: [],
      quiz: [
        { q: 'ВГОРУ або ВНИЗ на картці означає…', options: ['Стоп і тейк', 'Бік ціни до кінця часу угоди', 'Прогноз на весь тиждень'], answer: 1 },
        { q: 'Після таймера результат…', options: ['Ставить бот без тебе, скільки завгодно разів', 'Ти позначаєш сам, і в статистику він пишеться один раз', 'Потрібно обов’язково нове фото'], answer: 1 },
      ],
    },
    en: {
      kicker: 'Lesson 5',
      title: 'How to read a club signal',
      blocks: [
        { title: 'The price', text: 'UP or DOWN is the side until the trade time ends. The number beside it is a market reference and moves only a little. There is no stop and no take-profit: at expiry only the side of the price counts.' },
        { title: 'The chart', text: 'Under the card are the candles taken from the photo. The direction comes from the candles on the right. Strength is only 60, 65, 72 or 78.' },
        { title: 'After the timer', text: 'You mark whether the trade hit. A win or a loss is written to statistics once and gives XP on your profile. Pressing again does not double the same trade.' },
      ],
      quiz: [
        { q: 'UP or DOWN on the card means…', options: ['A stop and a take-profit', 'The side of the price until the trade time ends', 'A forecast for the whole week'], answer: 1 },
        { q: 'After the timer, the result…', options: ['Is marked by the bot without you, as many times as you like', 'Is marked by you, and written to statistics once', 'Requires a new photo'], answer: 1 },
      ],
    },
    ru: {
      kicker: 'Урок 5',
      title: 'Как читать сигнал клуба',
      blocks: [
        { title: 'Цена', text: 'ВВЕРХ или ВНИЗ — сторона до конца времени сделки. Цифра рядом ориентирует по рынку и чуть-чуть двигается. Стопа и тейка здесь нет: на экспирации считается только сторона цены.' },
        { title: 'График', text: 'Под карточкой свечи, которые удалось отделить на снимке. Направление берётся с правых свечей. Сила только 60, 65, 72 или 78.' },
        { title: 'После таймера', text: 'Ты сам отмечаешь, зашла ли сделка. Плюс или минус пишется в статистику один раз и даёт XP в профиле. Повторное нажатие ту же сделку не удваивает.' },
      ],
      quiz: [
        { q: 'ВВЕРХ или ВНИЗ на карточке означает…', options: ['Стоп и тейк', 'Сторону цены до конца времени сделки', 'Прогноз на всю неделю'], answer: 1 },
        { q: 'После таймера результат…', options: ['Ставит бот без тебя, сколько угодно раз', 'Ты отмечаешь сам, и в статистику он пишется один раз', 'Обязательно нужно новое фото'], answer: 1 },
      ],
    },
  },
};

export function academyView(lesson: AcademyLesson, language: Language) {
  const row = packs[lesson.id];
  const pack = language === 'hi' ? row?.en : row?.[language];
  return {
    kicker: pack?.kicker ?? lesson.kicker,
    title: language === 'uk' || !pack ? lesson.title : pack.title,
    blocks: language === 'uk' || !pack || pack.blocks.length === 0 ? lesson.blocks : pack.blocks,
    quiz: pack?.quiz ?? packs[lesson.id]?.uk.quiz ?? [],
  };
}
