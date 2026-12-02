export type ChartDirection = 'BUY' | 'SELL';
export type FactorImpact = 'positive' | 'negative' | 'neutral';
export type FactorGroup = 'structure' | 'candle' | 'indicator' | 'summary';
export type AnalysisDepth = 'short' | 'mid' | 'full';

export interface ChartFactor {
  title: string;
  result: string;
  detail: string;
  impact: FactorImpact;
  group: FactorGroup;
}

export interface ChartVisionReport {
  kind: 'visual';
  status: 'signal' | 'insufficient';
  direction: ChartDirection | null;
  strength: number | null;
  weak: boolean;
  volatility: 'calm' | 'elevated' | 'unknown';
  factors: ChartFactor[];
  overlay: {
    points: { x: number; y: number }[];
    upper: number;
    lower: number;
    arrowX: number;
  };
  /** Image-space OHLC, y grows downward. Used to redraw the candles that were actually seen. */
  bars: { open: number; high: number; low: number; close: number }[];
  summary: string;
  candleCount: number;
}

interface Candle {
  x: number;
  high: number;
  low: number;
  open: number;
  close: number;
  bullish: boolean;
  upperWick: number;
  lowerWick: number;
  body: number;
}

const TF_MINUTES: Record<string, number> = {
  '1m': 1,
  '3m': 3,
  '5m': 5,
  '15m': 15,
  '30m': 30,
  '1h': 60,
  '4h': 240,
};

const DEPTH_CANDLES: Record<AnalysisDepth, number> = {
  short: 1,
  mid: 3,
  full: 5,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function candlesWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'свічка';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'свічки';
  return 'свічок';
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} хв`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourLabel = hours === 1 ? '1 год' : `${hours} год`;
  return rest === 0 ? hourLabel : `${hourLabel} ${rest} хв`;
}

/** Expiration is a fixed multiple of the selected chart candle, plus one candle when the latest ranges are wider. */
export function recommendExpiration(timeframeId: string, depth: AnalysisDepth, elevated: boolean): { minutes: number; label: string; reason: string } {
  const candleMinutes = TF_MINUTES[timeframeId] ?? 5;
  const count = DEPTH_CANDLES[depth] + (elevated ? 1 : 0);
  const minutes = candleMinutes * count;
  const horizon = depth === 'short' ? 'короткий' : depth === 'mid' ? 'середній' : 'детальний';
  const extra = elevated
    ? ' Останні свічки ширші за попередні, тому до горизонту додано ще одну свічку.'
    : '';
  return {
    minutes,
    label: formatMinutes(minutes),
    reason: `${horizon[0]?.toUpperCase()}${horizon.slice(1)} розбір тримає експірацію на ${count} ${candlesWord(count)} графіка ${formatMinutes(candleMinutes)}.${extra}`,
  };
}

function slopeOf(values: number[]): number {
  if (values.length < 3) return 0;
  const meanX = (values.length - 1) / 2;
  const meanY = values.reduce((sum, value) => sum + value, 0) / values.length;
  let num = 0;
  let den = 0;
  values.forEach((value, index) => {
    num += (index - meanX) * (value - meanY);
    den += (index - meanX) ** 2;
  });
  return den === 0 ? 0 : num / den;
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function readCandles(width: number, height: number, data: Uint8ClampedArray): Candle[] {
  const inkAt = (x: number) => {
    let green = 0;
    let red = 0;
    let top = height;
    let bottom = 0;
    for (let y = 0; y < height; y += 1) {
      const i = (y * width + x) * 4;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const isGreen = g > r + 28 && g > b && g > 50;
      const isRed = r > g + 28 && r > b && r > 50;
      if (!isGreen && !isRed) continue;
      if (isGreen) green += 1;
      else red += 1;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
    return { green, red, top, bottom, count: green + red };
  };

  const columns = Array.from({ length: width }, (_, x) => inkAt(x));
  const minInk = Math.max(5, Math.round(height * 0.025));
  const segments: [number, number][] = [];
  let start = -1;
  let sawCore = false;
  columns.forEach((column, x) => {
    const colored = column.count >= 3;
    const core = column.count >= minInk && column.bottom - column.top >= height * 0.03;
    if (colored && start < 0) start = x;
    if (core) sawCore = true;
    if (!colored && start >= 0) {
      if (sawCore) segments.push([start, x - 1]);
      start = -1;
      sawCore = false;
    }
  });
  if (start >= 0 && sawCore) segments.push([start, width - 1]);

  const candles: Candle[] = [];
  for (const [from, to] of segments) {
    const spanX = to - from + 1;
    if (spanX > width * 0.08) continue;
    let green = 0;
    let red = 0;
    let high = height;
    let low = 0;
    const rows = new Array<number>(height).fill(0);
    for (let x = from; x <= to; x += 1) {
      const column = columns[x];
      if (!column) continue;
      green += column.green;
      red += column.red;
      if (column.count === 0) continue;
      if (column.top < high) high = column.top;
      if (column.bottom > low) low = column.bottom;
      for (let y = column.top; y <= column.bottom; y += 1) {
        const i = (y * width + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        if ((g > r + 28 && g > b && g > 50) || (r > g + 28 && r > b && r > 50)) rows[y] += 1;
      }
    }
    const span = low - high;
    if (span < height * 0.035 || green + red < minInk) continue;
    const maxRow = Math.max(...rows);
    const bodyThreshold = Math.max(2, maxRow * 0.6);
    const bodyRows: number[] = [];
    for (let y = high; y <= low; y += 1) {
      if ((rows[y] ?? 0) >= bodyThreshold) bodyRows.push(y);
    }
    const bullish = green >= red;
    const bodyVisible = bodyRows.length >= 2 && maxRow >= 2;
    const bodyTop = bodyVisible ? (bodyRows[0] ?? high) : high;
    const bodyBottom = bodyVisible ? (bodyRows[bodyRows.length - 1] ?? low) : low;
    const open = bullish ? bodyBottom : bodyTop;
    const close = bullish ? bodyTop : bodyBottom;
    candles.push({
      x: (from + to) / 2 / width,
      high: high / height,
      low: low / height,
      open: open / height,
      close: close / height,
      bullish,
      upperWick: bodyVisible ? clamp((bodyTop - high) / span, 0, 1) : 0,
      lowerWick: bodyVisible ? clamp((low - bodyBottom) / span, 0, 1) : 0,
      body: bodyVisible ? clamp((bodyBottom - bodyTop) / span, 0, 1) : 1,
    });
  }
  return candles;
}

function impactFor(lean: ChartDirection | null, direction: ChartDirection): FactorImpact {
  if (!lean) return 'neutral';
  return lean === direction ? 'positive' : 'negative';
}

function emptyOverlay(): ChartVisionReport['overlay'] {
  return { points: [], upper: 0.2, lower: 0.8, arrowX: 0.8 };
}

function insufficientReport(): ChartVisionReport {
  return {
    kind: 'visual',
    status: 'insufficient',
    direction: null,
    strength: null,
    weak: false,
    volatility: 'unknown',
    candleCount: 0,
    overlay: emptyOverlay(),
    summary: 'На фото не видно окремих зелених і червоних свічок.',
    bars: [],
    factors: [
      {
        title: 'Якість графіка',
        result: 'Свічки не виділені',
        detail: 'Потрібен чіткіший знімок, де тіла свічок зелені й червоні і стоять окремо. Індикатори з такого кадру не рахуються, а напрямок без свічок не ставиться.',
        impact: 'neutral',
        group: 'summary',
      },
    ],
  };
}

/** Reads candle bodies, wicks and swing structure. Does not invent indicator numbers. */
export function analyzeRgba(width: number, height: number, data: Uint8ClampedArray, focus = 48): ChartVisionReport {
  const found = readCandles(width, height, data);
  const candles = found.slice(-focus);
  if (candles.length < 6) return insufficientReport();

  const closes = candles.map((candle) => candle.close);
  const slope = slopeOf(closes);
  const trend: ChartDirection | null = slope < -0.004 ? 'BUY' : slope > 0.004 ? 'SELL' : null;

  const half = Math.floor(candles.length / 2);
  const left = candles.slice(0, half);
  const right = candles.slice(half);
  const leftHigh = Math.min(...left.map((candle) => candle.high));
  const rightHigh = Math.min(...right.map((candle) => candle.high));
  const leftLow = Math.max(...left.map((candle) => candle.low));
  const rightLow = Math.max(...right.map((candle) => candle.low));
  const higherHigh = rightHigh < leftHigh - 0.012;
  const lowerHigh = rightHigh > leftHigh + 0.012;
  const higherLow = rightLow < leftLow - 0.012;
  const lowerLow = rightLow > leftLow + 0.012;
  const structure: ChartDirection | null = higherHigh && higherLow ? 'BUY' : lowerHigh && lowerLow ? 'SELL' : null;

  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2];
  if (!last || !prev) return insufficientReport();
  const recent = candles.slice(-3);
  const solidBulls = recent.filter((candle) => candle.bullish && candle.body >= 0.18).length;
  const solidBears = recent.filter((candle) => !candle.bullish && candle.body >= 0.18).length;
  const sequence: ChartDirection | null = solidBulls > solidBears ? 'BUY' : solidBears > solidBulls ? 'SELL' : null;

  const bullEngulf = last.bullish && !prev.bullish && last.close <= prev.open && last.open >= prev.close;
  const bearEngulf = !last.bullish && prev.bullish && last.open <= prev.close && last.close >= prev.open;
  const closePos = last.low === last.high ? 0.5 : (last.low - last.close) / (last.low - last.high);
  const bullPin = last.lowerWick >= 0.42 && last.body <= 0.38 && closePos > 0.62;
  const bearPin = last.upperWick >= 0.42 && last.body <= 0.38 && closePos < 0.38;
  const earlier = candles.slice(0, -1);
  const priorHigh = Math.min(...earlier.map((candle) => candle.high));
  const priorLow = Math.max(...earlier.map((candle) => candle.low));
  const falseBreakDown = last.low > priorLow + 0.012 && last.close < priorLow && last.lowerWick >= 0.35 && closePos > 0.55;
  const falseBreakUp = last.high < priorHigh - 0.012 && last.close > priorHigh && last.upperWick >= 0.35 && closePos < 0.45;
  const rangeLow = Math.max(...candles.map((candle) => candle.low));
  const rangeHigh = Math.min(...candles.map((candle) => candle.high));
  const levelBuy = last.low >= rangeLow - 0.015 && closePos > 0.62 && last.lowerWick >= 0.35 && last.lowerWick > last.upperWick;
  const levelSell = last.high <= rangeHigh + 0.015 && closePos < 0.38 && last.upperWick >= 0.35 && last.upperWick > last.lowerWick;

  let candleVote: ChartDirection | null = null;
  if (bullEngulf) candleVote = 'BUY';
  else if (bearEngulf) candleVote = 'SELL';
  else if (bullPin || falseBreakDown) candleVote = 'BUY';
  else if (bearPin || falseBreakUp) candleVote = 'SELL';
  else if (levelBuy) candleVote = 'BUY';
  else if (levelSell) candleVote = 'SELL';

  const earlyBodies = candles.slice(0, -3).map((candle) => candle.body);
  const recentBodies = recent.map((candle) => candle.body);
  const expanding = earlyBodies.length > 0 && average(recentBodies) > average(earlyBodies) * 1.25;
  const impulse: ChartDirection | null = expanding ? sequence : null;

  const votes = [trend, structure, sequence, candleVote, impulse].filter((vote): vote is ChartDirection => vote != null);
  const buyVotes = votes.filter((vote) => vote === 'BUY').length;
  const sellVotes = votes.filter((vote) => vote === 'SELL').length;
  let direction: ChartDirection;
  let weak = false;
  if (buyVotes > sellVotes) direction = 'BUY';
  else if (sellVotes > buyVotes) direction = 'SELL';
  else if (trend) direction = trend;
  else if (last.bullish) direction = 'BUY';
  else direction = 'SELL';
  if (buyVotes === sellVotes || Math.abs(buyVotes - sellVotes) <= 1 || votes.length < 3) weak = true;

  const share = votes.length === 0 ? 0.5 : Math.max(buyVotes, sellVotes) / votes.length;
  const strength = clamp(
    Math.round(30 + share * 40 + (votes.length >= 4 ? 8 : 0) + (Math.abs(buyVotes - sellVotes) >= 3 ? 8 : 0)),
    28,
    86,
  );

  const recentRange = average(candles.slice(-4).map((candle) => candle.low - candle.high));
  const olderRange = average(candles.slice(0, -4).map((candle) => candle.low - candle.high));
  const volatility = olderRange > 0 && recentRange > olderRange * 1.55 ? 'elevated' : 'calm';

  const side = direction === 'BUY' ? 'ВГОРУ' : 'ВНИЗ';
  const trendText = trend === 'BUY'
    ? 'Закриття свічок зліва направо піднімаються, права частина графіка вища. Це підтримує ВГОРУ.'
    : trend === 'SELL'
      ? 'Закриття свічок зліва направо опускаються, права частина графіка нижча. Це підтримує ВНИЗ.'
      : 'Закриття свічок майже на одному рівні. Тренд не дає переваги ні ВГОРУ, ні ВНИЗ.';
  const structureText = structure === 'BUY'
    ? 'Останній локальний максимум вищий за попередній, і останній мінімум теж вищий. Структура підтримує ВГОРУ.'
    : structure === 'SELL'
      ? 'Останній локальний максимум нижчий за попередній, і останній мінімум теж нижчий. Структура підтримує ВНИЗ.'
      : 'Максимуми і мінімуми правої половини графіка не вищі й не нижчі за ліву разом. Структура не підтверджує ні ВГОРУ, ні ВНИЗ.';
  const sequenceText = sequence === 'BUY'
    ? `З останніх трьох свічок ${solidBulls} закрилися вгору. Коротка серія підтримує ВГОРУ.`
    : sequence === 'SELL'
      ? `З останніх трьох свічок ${solidBears} закрилися вниз. Коротка серія підтримує ВНИЗ.`
      : 'Останні три свічки не мають переваги одного кольору. Серія не голосує.';
  const wickText = bullPin
    ? 'Остання свічка залишила довгу нижню тінь і закрилася у верхній частині свого діапазону. Нижчі ціни відхилені, це підтримує ВГОРУ.'
    : bearPin
      ? 'Остання свічка залишила довгу верхню тінь і закрилася в нижній частині свого діапазону. Вищі ціни відхилені, це підтримує ВНИЗ.'
      : last.lowerWick > last.upperWick && last.lowerWick >= 0.28
        ? 'Нижня тінь останньої свічки довша за верхню, але тіло не дає чистого відбою. Тіні лише м’яко схиляють до ВГОРУ.'
        : last.upperWick > last.lowerWick && last.upperWick >= 0.28
          ? 'Верхня тінь останньої свічки довша за нижню, але тіло не дає чистого відбою. Тіні лише м’яко схиляють до ВНИЗ.'
          : 'Довгої тіні, яка відхиляє ціну від краю свічки, на останній свічці немає.';
  const engulfText = bullEngulf
    ? 'Остання висхідна свічка перекриває тіло попередньої низхідної. Поглинання підтримує ВГОРУ.'
    : bearEngulf
      ? 'Остання низхідна свічка перекриває тіло попередньої висхідної. Поглинання підтримує ВНИЗ.'
      : 'Поглинання попередньої свічки не знайдено.';
  const levelLean: ChartDirection | null = falseBreakDown || levelBuy ? 'BUY' : falseBreakUp || levelSell ? 'SELL' : null;
  const levelText = falseBreakDown
    ? 'Нижня тінь пішла під попередні мінімуми, а закриття повернулося назад у діапазон. Це схоже на хибний пробій вниз і підтримує ВГОРУ.'
    : falseBreakUp
      ? 'Верхня тінь вийшла над попередні максимуми, а закриття повернулося в діапазон. Це схоже на хибний пробій вгору і підтримує ВНИЗ.'
      : levelBuy
        ? 'Остання свічка торкнулася нижньої межі видимого руху і закрилася вище. Реакція від нижньої зони підтримує ВГОРУ. Ціни зі шкали не зчитані.'
        : levelSell
          ? 'Остання свічка торкнулася верхньої межі видимого руху і закрилася нижче. Реакція від верхньої зони підтримує ВНИЗ. Ціни зі шкали не зчитані.'
          : 'Остання свічка не відбилася від краю видимого діапазону. Окремої реакції від підтримки чи опору немає.';
  const impulseText = impulse === 'BUY'
    ? 'Тіла останніх свічок більші за попередні і закриваються вгору. Імпульс підтримує ВГОРУ.'
    : impulse === 'SELL'
      ? 'Тіла останніх свічок більші за попередні і закриваються вниз. Імпульс підтримує ВНИЗ.'
      : 'Тіла останніх свічок не ширші за попередні. Імпульс не додає окремого голосу.';

  const agreed = [
    trend === direction ? 'тренд' : null,
    structure === direction ? 'структура' : null,
    sequence === direction ? 'серія свічок' : null,
    candleVote === direction ? 'остання свічка' : null,
    impulse === direction ? 'імпульс' : null,
  ].filter((item): item is string => item != null);
  const opposed = [
    trend && trend !== direction ? 'тренд' : null,
    structure && structure !== direction ? 'структура' : null,
    sequence && sequence !== direction ? 'серія свічок' : null,
    candleVote && candleVote !== direction ? 'остання свічка' : null,
    impulse && impulse !== direction ? 'імпульс' : null,
  ].filter((item): item is string => item != null);
  const summary = weak
    ? `Перевага в бік ${side} слабка. Сигнал є, але підтверджень мало.`
    : `Сукупність свічкових факторів дає перевагу ${side}.`;

  const factors: ChartFactor[] = [
    { title: 'Напрям тренду', result: trend === 'BUY' ? 'Висхідний' : trend === 'SELL' ? 'Низхідний' : 'Боковий', detail: trendText, impact: impactFor(trend, direction), group: 'structure' },
    { title: 'Структура ринку', result: structure === 'BUY' ? 'Higher High і Higher Low' : structure === 'SELL' ? 'Lower High і Lower Low' : 'Без єдиної структури', detail: structureText, impact: impactFor(structure, direction), group: 'structure' },
    { title: 'Реакція від діапазону', result: levelLean === 'BUY' ? 'Відбій знизу' : levelLean === 'SELL' ? 'Відбій зверху' : 'Без реакції', detail: levelText, impact: impactFor(levelLean, direction), group: 'structure' },
    { title: 'Послідовність свічок', result: sequence === 'BUY' ? 'Серія вгору' : sequence === 'SELL' ? 'Серія вниз' : 'Змішана серія', detail: sequenceText, impact: impactFor(sequence, direction), group: 'candle' },
    { title: 'Тіні свічок', result: bullPin ? 'Довга нижня тінь' : bearPin ? 'Довга верхня тінь' : 'Без чистого відбою', detail: wickText, impact: bullPin ? impactFor('BUY', direction) : bearPin ? impactFor('SELL', direction) : 'neutral', group: 'candle' },
    { title: 'Поглинання', result: bullEngulf ? 'Висхідне поглинання' : bearEngulf ? 'Низхідне поглинання' : 'Немає поглинання', detail: engulfText, impact: bullEngulf ? impactFor('BUY', direction) : bearEngulf ? impactFor('SELL', direction) : 'neutral', group: 'candle' },
    { title: 'Імпульс', result: impulse === 'BUY' ? 'Покупці сильніші' : impulse === 'SELL' ? 'Продавці сильніші' : 'Без прискорення', detail: impulseText, impact: impactFor(impulse, direction), group: 'candle' },
    {
      title: 'Індикатори',
      result: 'Не розраховані',
      detail: 'EMA 9, 21, 50 і 200, RSI, MACD, Bollinger, Stochastic і ATR потрібні зі свічок OHLC. Для цього активу такої стрічки немає, а числа з фото не зчитуються, тому вони не входять у напрямок.',
      impact: 'neutral',
      group: 'indicator',
    },
    {
      title: 'Підсумок',
      result: side,
      detail: `Напрям ${side} зібрано з факторів: ${agreed.length ? agreed.join(', ') : 'остання свічка'}. ${opposed.length ? `Супротив дають: ${opposed.join(', ')}.` : 'Суттєвого супротиву між ними немає.'} Оцінка сили — це узгодженість факторів, не ймовірність прибутку.`,
      impact: 'positive',
      group: 'summary',
    },
  ];

  return {
    kind: 'visual',
    status: 'signal',
    direction,
    strength: weak ? Math.min(strength, 48) : strength,
    weak,
    volatility,
    factors,
    candleCount: candles.length,
    overlay: {
      points: candles.map((candle) => ({ x: candle.x, y: candle.close })),
      upper: rangeHigh,
      lower: rangeLow,
      arrowX: last.x,
    },
    bars: candles.map((candle) => ({
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
    })),
    summary,
  };
}

export async function analyzeImageElement(
  image: CanvasImageSource,
  width: number,
  height: number,
  focus = 48,
): Promise<ChartVisionReport> {
  const maxWidth = 520;
  const scale = Math.min(1, maxWidth / Math.max(1, width));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(image, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  return analyzeRgba(w, h, pixels.data, focus);
}
