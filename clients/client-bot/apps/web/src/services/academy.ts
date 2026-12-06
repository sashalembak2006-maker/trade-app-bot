const KEY = 'damir-club-academy-v1';
const EVENT = 'damir-academy';

export interface AcademyLesson {
  id: string;
  title: string;
  minutes: number;
  xp: number;
  kicker: string;
  blocks: { title: string; text: string }[];
}

export const ACADEMY: AcademyLesson[] = [
  {
    id: 'pocket',
    title: 'Що таке Pocket Option',
    minutes: 3,
    xp: 15,
    kicker: 'Урок 1',
    blocks: [
      {
        title: 'Це не купівля активу',
        text: 'Pocket Option — термінал бінарних опціонів. Ти не купуєш євро чи золото. Ти обираєш, чи ціна на екрані буде вище або нижче до фіксованого часу.',
      },
      {
        title: 'Як закривається угода',
        text: 'Якщо наприкінці часу ціна по той бік, куди поставлено, брокер платить відсоток, який було видно до входу. Якщо ні — сума цієї угоди списується. Проміжний шлях ціни не рахується.',
      },
      {
        title: 'Чому клуб просить скріншот',
        text: 'Напрям угоди клуб читає зі свічок на фото. Цифра поруч — орієнтир ринку по цій парі, вона трохи рухається. Сам знімок у результаті не показується.',
      },
    ],
  },
  {
    id: 'otc',
    title: 'Що таке OTC пари',
    minutes: 4,
    xp: 20,
    kicker: 'Урок 2',
    blocks: [
      {
        title: 'Поза біржею',
        text: 'OTC означає over the counter: угода йде з брокером, а не через біржовий стакан. Напис EUR/USD OTC — це пара термінала, не тік біржі CME чи EBS.',
      },
      {
        title: 'Коли вона на екрані',
        text: 'Такі пари лишаються в терміналі, коли міжбанк закритий, і торгуються окремо навіть у робочі години. Свічки може малювати модель брокера. Схожість на біржовий графік не робить їх біржовими.',
      },
      {
        title: 'Що з цього випливає',
        text: 'Сигнал клубу читає свічки саме цього знімка. Інша секунда, інший таймфрейм або інший брокер дають іншу картину. Переносити угоду «на око» в інше вікно не варто.',
      },
    ],
  },
  {
    id: 'risk',
    title: 'Ризик-менеджмент',
    minutes: 4,
    xp: 25,
    kicker: 'Урок 3',
    blocks: [
      {
        title: 'Рахуй серію, не одну свічку',
        text: 'У бінарному опціоні одна угода або платить фіксований відсоток, або забирає ставку цілком. Ризик — це частина депозиту на всю серію, разом із перекриттями.',
      },
      {
        title: 'Робоча межа',
        text: 'Перша ставка серії — близько 1–2% депозиту. Десять відсотків на перший вхід лишають замало місця, якщо доведеться ставити далі. Гроші, які не можна втратити, у термінал не кладуть.',
      },
      {
        title: 'Сила сигналу',
        text: 'На картці сила лише 60, 65, 72 або 78. Це згода факторів на знімку, не обіцянка виплати. Три мінуси поспіль — привід зупинитись, а не підняти суму.',
      },
    ],
  },
  {
    id: 'cover',
    title: 'Як працює перекриття',
    minutes: 4,
    xp: 25,
    kicker: 'Урок 4',
    blocks: [
      {
        title: 'Навіщо воно',
        text: 'Перекриття — наступна угода з більшою сумою за тим самим знімком. Напрям читається з правих свічок заново: якщо край графіка розвернувся, бік змінюється. Один плюс має перекрити попередні мінуси серії.',
      },
      {
        title: 'Ланцюг у клубі',
        text: 'Після таймера є «Угода зайшла» і «Перекриття 1», далі 2 і 3. Після третього лишається зафіксувати плюс або мінус. Нове фото не потрібне: клуб лишає той самий знімок.',
      },
      {
        title: 'Ціна помилки',
        text: 'Суми йдуть як 1, 2, 4 і 8. Чотири мінуси поспіль забирають 15 перших ставок. Тому перекриття має сенс лише від маленького входу. Якщо четверта сума не вміщається в депозит, серію не починають.',
      },
    ],
  },
  {
    id: 'signal',
    title: 'Як читати сигнал клубу',
    minutes: 3,
    xp: 20,
    kicker: 'Урок 5',
    blocks: [
      {
        title: 'Ціна',
        text: 'ВГОРУ або ВНИЗ — бік до кінця часу угоди. Цифра поруч орієнтує по ринку і трохи рухається. Стопа і тейка тут немає: на експірації рахується лише бік ціни.',
      },
      {
        title: 'Графік',
        text: 'Під карткою свічки зі знімка. Напрям береться з правих свічок. Сила сигналу — лише 60, 65, 72 або 78.',
      },
      {
        title: 'Після таймера',
        text: 'Ти сам позначаєш, чи зайшла угода. Плюс або мінус пишеться в статистику один раз і дає XP у профілі. Повторне натискання ту саму угоду не подвоює.',
      },
    ],
  },
];

interface AcademyStore {
  lessons: string[];
  trades: Record<string, number>;
}

function empty(): AcademyStore {
  return { lessons: [], trades: {} };
}

function read(): AcademyStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as AcademyStore;
    return {
      lessons: Array.isArray(parsed.lessons) ? parsed.lessons : [],
      trades: parsed.trades && typeof parsed.trades === 'object' ? parsed.trades : {},
    };
  } catch {
    return empty();
  }
}

function write(store: AcademyStore) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function lessonXp(store = read()): number {
  return ACADEMY.filter((lesson) => store.lessons.includes(lesson.id)).reduce((sum, lesson) => sum + lesson.xp, 0);
}

export function tradeXp(store = read()): number {
  return Object.values(store.trades).reduce((sum, value) => sum + value, 0);
}

export type RankKey = 'novice' | 'pupil' | 'trader' | 'analyst' | 'club';

export function rankFor(total: number): { name: string; key: RankKey; next: number | null } {
  const steps: { at: number; name: string; key: RankKey }[] = [
    { at: 0, name: 'Новачок', key: 'novice' },
    { at: 30, name: 'Учень', key: 'pupil' },
    { at: 80, name: 'Трейдер', key: 'trader' },
    { at: 160, name: 'Аналітик', key: 'analyst' },
    { at: 280, name: 'Клуб', key: 'club' },
  ];
  let name = steps[0]?.name ?? 'Новачок';
  let key: RankKey = steps[0]?.key ?? 'novice';
  let next: number | null = steps[1]?.at ?? null;
  steps.forEach((step, index) => {
    if (total >= step.at) {
      name = step.name;
      key = step.key;
      next = steps[index + 1]?.at ?? null;
    }
  });
  return { name, key, next };
}

export function readAcademyProgress() {
  const store = read();
  const lessons = lessonXp(store);
  const trades = tradeXp(store);
  const total = lessons + trades;
  const rank = rankFor(total);
  return {
    total,
    lessons,
    trades,
    done: store.lessons,
    doneCount: store.lessons.length,
    rank: rank.name,
    rankKey: rank.key,
    nextRankAt: rank.next,
  };
}

export function lessonUnlocked(id: string, done = read().lessons): boolean {
  const index = ACADEMY.findIndex((lesson) => lesson.id === id);
  if (index <= 0) return index === 0;
  const previous = ACADEMY[index - 1];
  return previous != null && done.includes(previous.id);
}

export function completeAcademyLesson(id: string): number {
  const lesson = ACADEMY.find((item) => item.id === id);
  if (!lesson) return 0;
  const store = read();
  if (!lessonUnlocked(id, store.lessons) || store.lessons.includes(id)) return 0;
  store.lessons = [...store.lessons, id];
  write(store);
  return lesson.xp;
}

export function noteTradeXp(key: string, result: 'win' | 'loss'): number {
  if (!key) return 0;
  const store = read();
  if (store.trades[key]) return 0;
  const amount = result === 'win' ? 12 : 6;
  store.trades[key] = amount;
  write(store);
  return amount;
}

export function subscribeAcademy(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
