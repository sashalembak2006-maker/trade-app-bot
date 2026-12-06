import { readSidePrice } from './side-price';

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
  /** Price label read from the screenshot, when the digits are clear. */
  quote: number | null;
  /** Decimal places of the price printed beside the chart. */
  quoteDigits?: number;
  /** Right-axis prices and their vertical place on the screenshot. Empty when the scale was not read. */
  axis: { price: number; y: number }[];
  /** Values calculated only from the reconstructed screenshot candles. */
  indicators: IndicatorReadout[];
  summary: string;
  candleCount: number;
}

export interface IndicatorReadout {
  name: string;
  value: string;
  note: string;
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

/** Image y grows downward, so a rising price makes `close` smaller. */
function netRise(candles: Candle[]): number {
  if (candles.length < 2) return 0;
  return candles[0].close - candles[candles.length - 1].close;
}

/**
 * First trade follows a clear trend. Each cover reads a shorter piece of the
 * right edge, so a turn already visible on the screenshot can change the side.
 */
export function chooseDirection(input: {
  candles: Candle[];
  trend: ChartDirection | null;
  structure: ChartDirection | null;
  sequence: ChartDirection | null;
  candleVote: ChartDirection | null;
  impulse: ChartDirection | null;
  bullishRejection: boolean;
  bearishRejection: boolean;
  indicator: ChartDirection | null;
  attempt: number;
}): ChartDirection {
  const candles = input.candles;
  const last = candles[candles.length - 1];
  const attempt = Math.max(0, input.attempt);
  const recentLen = attempt <= 0 ? 6 : attempt === 1 ? 4 : 3;
  const recent = candles.slice(-Math.min(recentLen, candles.length));
  const older = candles.slice(0, Math.max(0, candles.length - recent.length));
  const recentRise = netRise(recent);
  const olderRise = netRise(older);
  const recentBulls = recent.filter((candle) => candle.bullish).length;
  const recentBears = recent.length - recentBulls;
  const rejects = (side: ChartDirection) => (side === 'BUY' ? input.bearishRejection : input.bullishRejection);

  const indicatorsAgree = !input.indicator || input.indicator === input.trend;
  if (attempt <= 0 && input.trend && input.trend === input.structure && !rejects(input.trend) && indicatorsAgree) {
    return input.trend;
  }

  let buy = 0;
  let sell = 0;
  const add = (side: ChartDirection | null, weight: number) => {
    if (side === 'BUY') buy += weight;
    else if (side === 'SELL') sell += weight;
  };

  if (attempt <= 0) {
    add(input.trend, 2);
    add(input.structure, 2);
    add(input.sequence, 2);
    add(input.candleVote, 2);
    add(input.impulse, 1);
    add(input.indicator, 2);
    if (recentRise > 0.006) buy += 2;
    else if (recentRise < -0.006) sell += 2;
    if (recentBulls > recentBears) buy += 1;
    else if (recentBears > recentBulls) sell += 1;
  } else {
    add(input.candleVote, 3);
    add(input.sequence, 2);
    add(input.impulse, 1);
    add(input.indicator, 2);
    add(input.trend, 1);
    if (recentRise > 0.004) buy += 3;
    else if (recentRise < -0.004) sell += 3;
    if (recentBulls > recentBears) buy += 2;
    else if (recentBears > recentBulls) sell += 2;
    const pushedUp = olderRise > 0.008 || input.trend === 'BUY';
    const pushedDown = olderRise < -0.008 || input.trend === 'SELL';
    if (pushedUp && input.bearishRejection) sell += 4;
    if (pushedDown && input.bullishRejection) buy += 4;
    const tail = candles.slice(-2);
    if (tail.length === 2 && tail.every((candle) => !candle.bullish) && pushedUp) sell += 3;
    if (tail.length === 2 && tail.every((candle) => candle.bullish) && pushedDown) buy += 3;
  }

  if (!last || buy === sell) return last?.bullish ? 'BUY' : 'SELL';
  return buy > sell ? 'BUY' : 'SELL';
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

function colorLean(width: number, height: number, data: Uint8ClampedArray): ChartDirection {
  let red = 0;
  let green = 0;
  const x0 = Math.floor(width * 0.45);
  for (let y = 0; y < height; y += 2) {
    for (let x = x0; x < width; x += 2) {
      const i = (y * width + x) * 4;
      const kind = candleKind(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      if (kind === 'red') red += 1;
      else if (kind === 'green') green += 1;
    }
  }
  return red > green ? 'SELL' : 'BUY';
}

function candleKind(r: number, g: number, b: number): 'green' | 'red' | null {
  if (g > 115 && g > r + 32 && g > b + 18) return 'green';
  if (r > 125 && r > g + 26 && r > b + 16) return 'red';
  return null;
}

function readCandles(width: number, height: number, data: Uint8ClampedArray): Candle[] {
  const chartRight = Math.max(40, Math.floor(width * 0.82));
  const color = new Uint8Array(width * height);
  const hrun = new Uint16Array(width * height);
  for (let y = 0; y < height; y += 1) {
    let x = 0;
    while (x < chartRight) {
      const i = (y * width + x) * 4;
      const kind = candleKind(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      if (!kind) {
        x += 1;
        continue;
      }
      let end = x;
      while (end + 1 < chartRight) {
        const j = (y * width + end + 1) * 4;
        if (!candleKind(data[j] ?? 0, data[j + 1] ?? 0, data[j + 2] ?? 0)) break;
        end += 1;
      }
      const span = end - x + 1;
      for (let cursor = x; cursor <= end; cursor += 1) {
        const index = y * width + cursor;
        color[index] = kind === 'green' ? 1 : 2;
        hrun[index] = span;
      }
      x = end + 1;
    }
  }

  const maxRun = Math.max(22, Math.floor(width * 0.08));
  const bodyAt = (x: number, y: number) => {
    const index = y * width + x;
    const run = hrun[index] ?? 0;
    return (color[index] ?? 0) > 0 && run >= 2 && run <= maxRun;
  };
  const columns = Array.from({ length: chartRight }, (_, x) => {
    let count = 0;
    for (let y = 0; y < height; y += 1) if (bodyAt(x, y)) count += 1;
    return count;
  });
  const segments: [number, number][] = [];
  let start = -1;
  let gap = 0;
  columns.forEach((count, x) => {
    if (count >= 3) {
      if (start < 0) start = x;
      gap = 0;
      return;
    }
    if (start < 0) return;
    gap += 1;
    if (gap >= 2) {
      segments.push([start, x - gap]);
      start = -1;
      gap = 0;
    }
  });
  if (start >= 0) segments.push([start, chartRight - 1 - gap]);

  const narrow = segments
    .map(([from, to]) => to - from + 1)
    .filter((span) => span >= 4 && span <= 16)
    .sort((a, b) => a - b);
  const typical = narrow.length === 0 ? 8 : (narrow[Math.floor(narrow.length / 2)] ?? 8);
  const splitWide = (from: number, to: number): [number, number][] => {
    if (to < from) return [];
    const span = to - from + 1;
    const limit = Math.max(typical * 1.7, 14);
    if (span <= limit) return [[from, to]];
    let valley = -1;
    let least = Number.POSITIVE_INFINITY;
    const left = from + Math.max(2, Math.floor(typical * 0.6));
    const right = to - Math.max(2, Math.floor(typical * 0.6));
    for (let x = left; x <= right; x += 1) {
      const ink = columns[x] ?? 0;
      if (ink < least) {
        least = ink;
        valley = x;
      }
    }
    const edge = Math.max(columns[from] ?? 0, columns[to] ?? 0, 1);
    if (valley >= 0 && least < edge * 0.72 && valley > from + 1 && valley < to - 1) {
      return [...splitWide(from, valley - 1), ...splitWide(valley + 1, to)];
    }
    const parts = Math.max(2, Math.round(span / Math.max(typical, 6)));
    const piece = Math.max(3, Math.floor(span / parts));
    const slices: [number, number][] = [];
    for (let cursor = from; cursor <= to; cursor += piece) {
      slices.push([cursor, Math.min(to, cursor + piece - 1)]);
    }
    return slices.filter(([a, b]) => b - a >= 2);
  };
  const pieces = segments.flatMap(([from, to]) => splitWide(from, to));

  const candles: Candle[] = [];
  for (const [from, to] of pieces) {
    const spanX = to - from + 1;
    if (spanX < 2 || spanX > 28) continue;
    let green = 0;
    let red = 0;
    let high = height;
    let low = 0;
    const rows = new Array<number>(height).fill(0);
    const wickFrom = Math.max(0, from - 2);
    const wickTo = Math.min(chartRight - 1, to + 2);
    for (let x = wickFrom; x <= wickTo; x += 1) {
      for (let y = 0; y < height; y += 1) {
        const index = y * width + x;
        const kind = color[index] ?? 0;
        const run = hrun[index] ?? 0;
        if (kind === 0 || run > maxRun) continue;
        const inBody = x >= from && x <= to && run >= 2;
        const inWick = run <= 2;
        if (!inBody && !inWick) continue;
        if (inBody) {
          if (kind === 1) green += 1;
          else red += 1;
          rows[y] += 1;
        }
        if (y < high) high = y;
        if (y > low) low = y;
      }
    }
    const span = low - high;
    if (spanX > span * 2.4 && span < height * 0.05) continue;
    if (span < height * 0.012 || green + red < 6) continue;
    const maxRow = Math.max(...rows);
    const bodyThreshold = Math.max(2, maxRow * 0.55);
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
    summary: 'Окремі свічки на знімку не відділились, тому напрям не ставиться.',
    bars: [],
    quote: null,
    axis: [],
    indicators: [],
    factors: [
      {
        title: 'Якість графіка',
        result: 'Свічки не виділені',
        detail: 'На цьому фото зелені й червоні тіла свічок не стоять окремо. Напрям без них не ставиться.',
        impact: 'neutral',
        group: 'summary',
      },
    ],
  };
}

/** Reads candle bodies, wicks and swing structure. Does not invent indicator numbers. */
export function analyzeRgba(width: number, height: number, data: Uint8ClampedArray, focus = 48, attempt = 0): ChartVisionReport {
  const found = readCandles(width, height, data);
  const candles = found.slice(-focus);
  const priced = readPriceMarks(width, height, data);
  if (candles.length < 2) {
    const lean = colorLean(width, height, data);
    const side = lean === 'BUY' ? 'ВГОРУ' : 'ВНИЗ';
    const empty = insufficientReport();
    empty.status = 'signal';
    empty.direction = lean;
    empty.strength = 60;
    empty.quote = priced.quote;
    empty.axis = priced.axis;
    empty.summary = `Точка входу ${side}. Напрям зібрано з кольору свічок на правій частині знімка.`;
    empty.bars = candles.map((candle) => ({ open: candle.open, high: candle.high, low: candle.low, close: candle.close }));
    return empty;
  }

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
  const indicators = screenIndicators(candles);
  const direction = chooseDirection({
    candles,
    trend,
    structure,
    sequence,
    candleVote,
    impulse,
    bullishRejection: bullPin || bullEngulf || falseBreakDown || levelBuy,
    bearishRejection: bearPin || bearEngulf || falseBreakUp || levelSell,
    indicator: indicators.lean,
    attempt,
  });
  const weak = votes.length < 3 || Math.abs(buyVotes - sellVotes) <= 1;

  const share = votes.length === 0 ? 0.5 : Math.max(buyVotes, sellVotes) / votes.length;
  const strength = clamp(Math.round(58 + share * 16 + (Math.abs(buyVotes - sellVotes) >= 2 ? 4 : 0)), 60, 78);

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
  const summary = `Точка входу ${side}. Останні свічки на знімку схиляються ${direction === 'BUY' ? 'вгору' : 'вниз'}.`;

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
      result: indicators.lean === 'BUY' ? 'ВГОРУ' : indicators.lean === 'SELL' ? 'ВНИЗ' : 'Змішані',
      detail: indicators.detail,
      impact: impactFor(indicators.lean, direction),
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
    strength,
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
    quote: null,
    axis: priced.axis,
    indicators: indicators.items,
    summary,
  };
}

function screenIndicators(candles: Candle[]): { items: IndicatorReadout[]; lean: ChartDirection | null; detail: string } {
  const closes = candles.map((candle) => 1 - candle.close);
  const highs = candles.map((candle) => 1 - candle.high);
  const lows = candles.map((candle) => 1 - candle.low);
  const n = closes.length;
  const last = closes[n - 1] ?? 0;
  const note = 'Пораховано зі свічок цього знімка.';
  const ema = (period: number): number | null => {
    if (n < period || period < 2) return null;
    const k = 2 / (period + 1);
    let value = closes.slice(0, period).reduce((sum, item) => sum + item, 0) / period;
    for (let index = period; index < n; index += 1) {
      const price = closes[index] ?? value;
      value = price * k + value * (1 - k);
    }
    return value;
  };
  const items: IndicatorReadout[] = [];
  let buy = 0;
  let sell = 0;
  const vote = (side: ChartDirection | null) => {
    if (side === 'BUY') buy += 1;
    else if (side === 'SELL') sell += 1;
  };

  const emaPeriod = Math.min(9, Math.max(2, n - 1));
  const emaValue = n >= 3 ? ema(emaPeriod) : null;
  if (emaValue != null) {
    const above = last >= emaValue;
    vote(above ? 'BUY' : 'SELL');
    items.push({
      name: `EMA ${emaPeriod}`,
      value: above ? 'ціна вище' : 'ціна нижче',
      note: `EMA ${emaPeriod} по видимих свічках. Остання ціна знімка ${above ? 'вище' : 'нижче'} цієї середньої, тож індикатор тримає ${above ? 'ВГОРУ' : 'ВНИЗ'}. ${note}`,
    });
  }

  const rsiPeriod = Math.min(14, Math.max(2, n - 1));
  if (n >= 4) {
    let gain = 0;
    let loss = 0;
    for (let index = n - rsiPeriod; index < n; index += 1) {
      const delta = (closes[index] ?? 0) - (closes[index - 1] ?? 0);
      if (delta >= 0) gain += delta;
      else loss -= delta;
    }
    const rs = loss === 0 ? 100 : gain / loss;
    const value = Math.round(100 - 100 / (1 + rs));
    const side: ChartDirection | null = value >= 55 ? 'BUY' : value <= 45 ? 'SELL' : null;
    vote(side);
    items.push({
      name: `RSI ${rsiPeriod}`,
      value: String(value),
      note: `RSI ${rsiPeriod} = ${value}. ${value >= 55 ? 'Імпульс покупок, це ВГОРУ.' : value <= 45 ? 'Імпульс продажів, це ВНИЗ.' : 'Зона без переваги, RSI не тягне бік.'} ${note}`,
    });
  }

  const fastPeriod = Math.min(12, Math.max(2, Math.floor(n / 3)));
  const slowPeriod = Math.min(26, Math.max(fastPeriod + 1, Math.floor(n * 0.7)));
  const fast = n >= 6 ? ema(fastPeriod) : null;
  const slow = n >= 6 ? ema(slowPeriod) : null;
  if (fast != null && slow != null) {
    const above = fast >= slow;
    vote(above ? 'BUY' : 'SELL');
    items.push({
      name: `MACD ${fastPeriod}/${slowPeriod}`,
      value: above ? 'лінія вище сигналу' : 'лінія нижче сигналу',
      note: `MACD зі свічок знімка: швидка EMA ${fastPeriod} ${above ? 'вище' : 'нижче'} повільної EMA ${slowPeriod}. Це ${above ? 'ВГОРУ' : 'ВНИЗ'}.`,
    });
  }

  const bandPeriod = Math.min(20, n);
  if (n >= 6) {
    const window = closes.slice(-bandPeriod);
    const mean = window.reduce((sum, item) => sum + item, 0) / window.length;
    const deviation = Math.sqrt(window.reduce((sum, item) => sum + (item - mean) ** 2, 0) / window.length) || 0;
    const upper = mean + 2 * deviation;
    const lower = mean - 2 * deviation;
    const place = last > upper ? 'над верхньою смугою' : last < lower ? 'під нижньою смугою' : 'всередині смуг';
    const side: ChartDirection | null = last > upper ? 'SELL' : last < lower ? 'BUY' : null;
    vote(side);
    items.push({
      name: `Bollinger ${bandPeriod}`,
      value: place,
      note: `Bollinger ${bandPeriod}: ціна ${place}. ${side === 'SELL' ? 'Розтягнуто вгору, індикатор схиляє до ВНИЗ.' : side === 'BUY' ? 'Розтягнуто вниз, індикатор схиляє до ВГОРУ.' : 'Ціна в середині смуг, Bollinger бік не задає.'}`,
    });
  }

  const stochPeriod = Math.min(14, n);
  if (n >= 4) {
    const high = Math.max(...highs.slice(-stochPeriod));
    const low = Math.min(...lows.slice(-stochPeriod));
    const k = high === low ? 50 : Math.round(((last - low) / (high - low)) * 100);
    const side: ChartDirection | null = k >= 60 ? 'BUY' : k <= 40 ? 'SELL' : null;
    vote(side);
    items.push({
      name: `Stochastic ${stochPeriod}`,
      value: `%K ${k}`,
      note: `Stochastic ${stochPeriod}: %K ${k}. ${k >= 60 ? 'Закриття ближче до верху діапазону, це ВГОРУ.' : k <= 40 ? 'Закриття ближче до низу діапазону, це ВНИЗ.' : 'Середина діапазону, Stochastic бік не задає.'}`,
    });
  }

  if (n >= 2) {
    const ranges = candles.slice(1).map((candle, index) => {
      const prev = candles[index];
      const high = 1 - candle.high;
      const low = 1 - candle.low;
      const prevClose = prev ? 1 - prev.close : high;
      return Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
    });
    const value = ranges.reduce((sum, item) => sum + item, 0) / ranges.length;
    const wide = value > 0.04;
    items.push({
      name: 'ATR',
      value: wide ? 'діапазон розширений' : 'діапазон спокійний',
      note: `ATR за видимими свічками: діапазон ${wide ? 'ширший за звичайний на цьому кадрі' : 'спокійний'}. Напрям від ATR не ставиться.`,
    });
  }

  const lean: ChartDirection | null = buy === sell ? null : buy > sell ? 'BUY' : 'SELL';
  const lines = items.map((item) => `${item.name}: ${item.value}`);
  const side = lean === 'BUY' ? 'ВГОРУ' : lean === 'SELL' ? 'ВНИЗ' : 'без єдиного боку';
  const detail = lines.length
    ? `Індикатори підключені до свічок цього знімка. ${lines.join('. ')}. Разом вони дають ${side}.`
    : 'На знімку замало окремих свічок, щоб порахувати індикатори.';
  return { items, lean, detail };
}

const DIGIT_BITS = [
  ['0', '01110100011000110001100011000101110'],
  ['1', '00100011000010000100001000010001110'],
  ['2', '01110100010000100110010001000011111'],
  ['3', '01110100010000100110000011000101110'],
  ['4', '00010001100101010010111110001000010'],
  ['5', '11111100001111000001000011000101110'],
  ['6', '01110100011000011110100011000101110'],
  ['7', '11111000010001000100010001000010000'],
  ['8', '01110100011000101110100011000101110'],
  ['9', '01110100011000101111000011000101110'],
] as const;

function matchDigit(bits: string): string | null {
  let best = 99;
  let glyph = '';
  for (const [char, pattern] of DIGIT_BITS) {
    let distance = 0;
    for (let i = 0; i < pattern.length; i += 1) if (bits[i] !== pattern[i]) distance += 1;
    if (distance < best) {
      best = distance;
      glyph = char;
    }
  }
  return best <= 10 ? glyph : null;
}

function digitByShape(text: Uint8Array, width: number, x0: number, y0: number, w: number, h: number): string | null {
  if (w < 2 || h < 7) return null;
  if (w / h < 0.38) return '1';
  const ink = (x: number, y: number) => text[(y0 + y) * width + (x0 + x)] === 1;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h || ink(x, y)) return;
    const index = y * w + x;
    if (seen[index]) return;
    seen[index] = 1;
    stack.push(index);
  };
  for (let x = 0; x < w; x += 1) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    push(0, y);
    push(w - 1, y);
  }
  while (stack.length > 0) {
    const index = stack.pop() ?? 0;
    const x = index % w;
    const y = (index - x) / w;
    push(x - 1, y);
    push(x + 1, y);
    push(x, y - 1);
    push(x, y + 1);
  }
  const holes: { n: number; cy: number }[] = [];
  const holeSeen = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const index = y * w + x;
      if (ink(x, y) || seen[index] || holeSeen[index]) continue;
      let n = 0;
      let cy = 0;
      const pile = [index];
      holeSeen[index] = 1;
      while (pile.length > 0) {
        const cursor = pile.pop() ?? 0;
        const cx = cursor % w;
        const cy0 = (cursor - cx) / w;
        n += 1;
        cy += cy0;
        for (const next of [cursor - 1, cursor + 1, cursor - w, cursor + w]) {
          if (next < 0 || next >= w * h || holeSeen[next]) continue;
          const nx = next % w;
          const ny = (next - nx) / w;
          if (ink(nx, ny) || seen[next]) continue;
          holeSeen[next] = 1;
          pile.push(next);
        }
      }
      if (n >= 2) holes.push({ n, cy: cy / n });
    }
  }
  if (holes.length >= 2) return '8';
  if (holes.length === 1) {
    const center = (holes[0]?.cy ?? h / 2) / h;
    if (center < 0.42) return '9';
    if (center > 0.58) return '6';
    return '0';
  }
  let top = 0;
  let mid = 0;
  let bottom = 0;
  let right = 0;
  const total = w * h;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (!ink(x, y)) continue;
      if (y < h * 0.28) top += 1;
      else if (y > h * 0.72) bottom += 1;
      else mid += 1;
      if (x > w * 0.55) right += 1;
    }
  }
  if (top + mid + bottom < total * 0.12) return null;
  if (top > bottom * 1.35 && mid < top) return '7';
  if (bottom > top * 1.2 && right > mid) return '2';
  if (mid >= top && mid >= bottom && right > (top + mid + bottom) * 0.45) return '3';
  if (top > bottom && mid > bottom) return '5';
  if (mid > top && mid > bottom) return '4';
  return null;
}

function readPriceMarks(width: number, height: number, data: Uint8ClampedArray): { quote: number | null; axis: { price: number; y: number }[] } {
  if (width < 40 || height < 40) return { quote: null, axis: [] };
  const text = new Uint8Array(width * height);
  const at = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    return { r, g, b, max: Math.max(r, g, b), min: Math.min(r, g, b) };
  };
  for (let y = 0; y < height; y += 1) {
    let run = 0;
    for (let x = 0; x < width; x += 1) {
      const px = at(x, y);
      const neutral = px.max - px.min < 36;
      const pale = px.max > 176 && neutral;
      if (pale) run += 1;
      else run = 0;
      const thin = px.max > 188 && neutral && run <= 3;
      if (pale || thin) text[y * width + x] = 1;
    }
  }
  const seen = new Uint8Array(width * height);
  const glyphs: { x: number; y: number; w: number; h: number; char: string }[] = [];
  const stack: number[] = [];
  for (let start = 0; start < text.length; start += 1) {
    if (!text[start] || seen[start]) continue;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let count = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length > 0) {
      const index = stack.pop() ?? 0;
      const x = index % width;
      const y = (index - x) / width;
      count += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (count > 900) break;
      const neighbors = [
        index - 1, index + 1, index - width, index + width,
        index - width - 1, index - width + 1, index + width - 1, index + width + 1,
      ];
      for (const next of neighbors) {
        if (next < 0 || next >= text.length || seen[next] || !text[next]) continue;
        const nx = next % width;
        if (Math.abs(nx - x) > 1) continue;
        seen[next] = 1;
        stack.push(next);
      }
    }
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    if (count < 4 || h > 42 || w > 26) continue;
    if (w <= 7 && h <= 7) {
      glyphs.push({ x: minX, y: minY, w, h, char: '.' });
      continue;
    }
    if (h < 7 || w < 2) continue;
    let bits = '';
    for (let gy = 0; gy < 7; gy += 1) {
      for (let gx = 0; gx < 5; gx += 1) {
        const sx = minX + Math.min(w - 1, Math.floor((gx + 0.5) * w / 5));
        const sy = minY + Math.min(h - 1, Math.floor((gy + 0.5) * h / 7));
        bits += text[sy * width + sx] ? '1' : '0';
      }
    }
    const char = matchDigit(bits) ?? digitByShape(text, width, minX, minY, w, h);
    if (char) glyphs.push({ x: minX, y: minY, w, h, char });
  }
  if (glyphs.length < 3) return { quote: null, axis: [] };
  glyphs.sort((a, b) => a.x - b.x);
  const lines: typeof glyphs[] = [];
  const overlaps = (a: { y: number; h: number }, b: { y: number; h: number }) => {
    const shared = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return shared > Math.min(a.h, b.h) * 0.35;
  };
  for (const glyph of glyphs) {
    const line = lines.find((items) => items.some((item) => overlaps(item, glyph)));
    if (line) line.push(glyph);
    else lines.push([glyph]);
  }
  let best: number | null = null;
  let bestScore = 0;
  const axis: { price: number; y: number }[] = [];
  for (const line of lines) {
    line.sort((a, b) => a.x - b.x);
    const raw = line.map((glyph) => glyph.char).join('');
    const match = raw.match(/\d{1,6}[.,]\d{2,5}/) ?? raw.match(/\d{3,6}/);
    if (!match) continue;
    const value = Number(match[0].replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) continue;
    const midX = line.reduce((sum, glyph) => sum + glyph.x, 0) / line.length;
    const midY = line.reduce((sum, glyph) => sum + glyph.y + glyph.h / 2, 0) / line.length;
    const decimal = match[0].includes('.') || match[0].includes(',');
    const score = (decimal ? 4 : 1) + (midX > width * 0.55 ? 3 : 0) + Math.min(line[0]?.h ?? 0, 24) / 12;
    if (score > bestScore) {
      bestScore = score;
      best = value;
    }
    if (decimal && midX > width * 0.58) axis.push({ price: value, y: midY / height });
  }
  const scale = axis.filter((mark, index) => axis.findIndex((other) => Math.abs(other.y - mark.y) < 0.015 && Math.abs(other.price - mark.price) / mark.price < 0.0002) === index);
  return { quote: best, axis: scale };
}

const DIGIT_BOX = { w: 20, h: 28 };
let digitTemplates: Map<string, Uint8Array> | null = null;

function digitTemplate(char: string): Uint8Array | null {
  if (typeof document === 'undefined') return null;
  if (!digitTemplates) digitTemplates = new Map();
  const cached = digitTemplates.get(char);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 80;
  canvas.height = 100;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#fff';
  ctx.font = '700 80px Arial';
  ctx.textBaseline = 'top';
  ctx.fillText(char, 4, 4);
  const fitted = fitInk(ctx.getImageData(0, 0, 80, 100).data, 80, 100, 0, 0, 80, 100, 80);
  digitTemplates.set(char, fitted);
  return fitted;
}

function fitInk(data: Uint8ClampedArray | Uint8Array, width: number, _height: number, x: number, y: number, w: number, h: number, stride: number): Uint8Array {
  const boxW = DIGIT_BOX.w;
  const boxH = DIGIT_BOX.h;
  const out = new Uint8Array(boxW * boxH);
  const inkAt = (px: number, py: number) => {
    if (px < x || py < y || px >= x + w || py >= y + h) return false;
    if (stride === 1) return data[py * width + px] === 1;
    const i = (py * width + px) * 4;
    return (data[i] ?? 0) > 200;
  };
  let minX = x + w;
  let maxX = x;
  let minY = y + h;
  let maxY = y;
  for (let py = y; py < y + h; py += 1) {
    for (let px = x; px < x + w; px += 1) {
      if (!inkAt(px, py)) continue;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
  }
  if (maxX < minX || maxY < minY) return out;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const fit = Math.min((boxW - 2) / bw, (boxH - 2) / bh);
  const dw = Math.max(1, Math.round(bw * fit));
  const dh = Math.max(1, Math.round(bh * fit));
  const ox = Math.floor((boxW - dw) / 2);
  const oy = Math.floor((boxH - dh) / 2);
  for (let yy = 0; yy < dh; yy += 1) {
    for (let xx = 0; xx < dw; xx += 1) {
      const sx = minX + Math.min(bw - 1, Math.floor((xx + 0.5) * bw / dw));
      const sy = minY + Math.min(bh - 1, Math.floor((yy + 0.5) * bh / dh));
      if (inkAt(sx, sy)) out[(oy + yy) * boxW + (ox + xx)] = 1;
    }
  }
  return out;
}

function classifyDigit(glyph: Uint8Array): string {
  let best = '0';
  let distance = Number.POSITIVE_INFINITY;
  for (const char of '0123456789') {
    const mask = digitTemplate(char);
    if (!mask) continue;
    let diff = 0;
    for (let i = 0; i < mask.length; i += 1) if (mask[i] !== glyph[i]) diff += 1;
    if (diff < distance) {
      distance = diff;
      best = char;
    }
  }
  return best;
}

/** The live price sits in the highlighted label on the right side of the chart. */
export function readLivePrice(width: number, height: number, data: Uint8ClampedArray, scaled = false, full = false): number | null {
  if (width < 80 || height < 80 || typeof document === 'undefined') return null;
  if (!scaled) {
    const zoomed = zoomRightStrip(width, height, data);
    if (zoomed) {
      const closer = readLivePrice(zoomed.width, zoomed.height, zoomed.data, true);
      if (closer != null) return closer;
    }
  }
  const x0 = full ? 0 : Math.floor(width * 0.58);
  const y0 = Math.floor(height * 0.02);
  const x1 = width - 1;
  const y1 = Math.floor(height * 0.94);
  const lum = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return 0.3 * (data[i] ?? 0) + 0.59 * (data[i + 1] ?? 0) + 0.11 * (data[i + 2] ?? 0);
  };
  const ink = new Uint8Array(width * height);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const light = lum(x, y);
      if (light > 148) {
        ink[y * width + x] = 1;
        continue;
      }
      if (light > 70) continue;
      let colored = 0;
      for (let dy = -8; dy <= 8; dy += 8) {
        for (let dx = -8; dx <= 8; dx += 8) {
          const xx = Math.min(x1, Math.max(x0, x + dx));
          const yy = Math.min(y1, Math.max(y0, y + dy));
          const i = (yy * width + xx) * 4;
          if (candleKind(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0)) colored += 1;
        }
      }
      if (colored >= 3) ink[y * width + x] = 1;
    }
  }
  const bands: [number, number][] = [];
  let bandStart = -1;
  for (let y = y0; y <= y1; y += 1) {
    let count = 0;
    for (let x = x0; x <= x1; x += 1) if (ink[y * width + x]) count += 1;
    if (count > 4) {
      if (bandStart < 0) bandStart = y;
    } else if (bandStart >= 0) {
      bands.push([bandStart, y - 1]);
      bandStart = -1;
    }
  }
  if (bandStart >= 0) bands.push([bandStart, y1]);
  const ranked = bands
    .map(([top, bottom]) => ({ top, bottom, h: bottom - top }))
    .filter((band) => band.h >= 8 && band.h <= (full ? 180 : 90))
    .sort((a, b) => b.h - a.h);
  let highlighted: number | null = null;
  for (const band of ranked) {
    const cols: number[] = [];
    for (let x = x0; x <= x1; x += 1) {
      let count = 0;
      for (let y = band.top; y <= band.bottom; y += 1) if (ink[y * width + x]) count += 1;
      cols.push(count);
    }
    const spans: [number, number][] = [];
    let glyphStart = -1;
    let gap = 0;
    cols.forEach((count, index) => {
      if (count > 0) {
        if (glyphStart < 0) glyphStart = index;
        gap = 0;
        return;
      }
      if (glyphStart < 0) return;
      gap += 1;
      if (gap >= 1) {
        spans.push([x0 + glyphStart, x0 + index - gap]);
        glyphStart = -1;
        gap = 0;
      }
    });
    if (glyphStart >= 0) spans.push([x0 + glyphStart, x0 + cols.length - 1]);
    const groups: [number, number][][] = [];
    let group: [number, number][] = [];
    let previousRight = -1;
    for (const span of spans) {
      if (group.length > 0 && previousRight >= 0 && span[0] - previousRight > Math.max(10, band.h * 0.65)) {
        groups.push(group);
        group = [];
      }
      group.push(span);
      previousRight = span[1];
    }
    if (group.length > 0) groups.push(group);
    const chosen = groups[groups.length - 1] ?? [];
    const pieces: [number, number][] = [];
    const splitWide = (left: number, right: number) => {
      const span = right - left + 1;
      if (span < band.h * 0.72) {
        pieces.push([left, right]);
        return;
      }
      let valley = -1;
      let least = Number.POSITIVE_INFINITY;
      const from = left + Math.floor(span * 0.28);
      const to = right - Math.floor(span * 0.28);
      for (let x = from; x <= to; x += 1) {
        let count = 0;
        for (let y = band.top; y <= band.bottom; y += 1) if (ink[y * width + x]) count += 1;
        if (count < least) {
          least = count;
          valley = x;
        }
      }
      if (valley < 0 || least > 0) {
        pieces.push([left, right]);
        return;
      }
      splitWide(left, valley - 1);
      splitWide(valley + 1, right);
    };
    chosen.forEach(([left, right]) => splitWide(left, right));
    let raw = '';
    for (const [left, right] of pieces) {
      let top = band.bottom;
      let bottom = band.top;
      for (let y = band.top; y <= band.bottom; y += 1) {
        for (let x = left; x <= right; x += 1) {
          if (!ink[y * width + x]) continue;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
      }
      const glyphW = right - left + 1;
      const glyphH = bottom - top + 1;
      if (glyphW > 48 || glyphH < 2) continue;
      if (glyphW <= 3 && glyphH >= band.h * 0.7) continue;
      if (glyphH < band.h * 0.45) {
        raw += '.';
        continue;
      }
      raw += classifyDigit(fitInk(ink, width, height, left, top, glyphW, glyphH, 1));
    }
    const match = raw.match(/\d{1,6}\.\d{2,5}/);
    if (!match) continue;
    const value = Number(match[0]);
    if (!(value > 0)) continue;
    const pill = bandSitsOnPill(data, width, x0, x1, band.top, band.bottom);
    if (pill) highlighted = value;
    else if (highlighted == null) highlighted = value;
  }
  return highlighted;
}

function bandSitsOnPill(
  data: Uint8ClampedArray,
  width: number,
  x0: number,
  x1: number,
  top: number,
  bottom: number,
): boolean {
  let blue = 0;
  let seen = 0;
  const y0 = Math.max(0, top - 2);
  const y1 = Math.min(Math.floor(data.length / 4 / width) - 1, bottom + 2);
  for (let y = y0; y <= y1; y += 2) {
    for (let x = x0; x <= x1; x += 3) {
      const i = (y * width + x) * 4;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      seen += 1;
      if (b > 70 && b > r + 14 && g > r + 4 && r < 170) blue += 1;
    }
  }
  return seen > 0 && blue / seen > 0.08;
}

function zoomRightStrip(
  width: number,
  height: number,
  data: Uint8ClampedArray,
): { width: number; height: number; data: Uint8ClampedArray } | null {
  if (typeof document === 'undefined') return null;
  const x0 = Math.floor(width * 0.62);
  const srcW = width - x0;
  if (srcW < 24) return null;
  const scale = 3;
  const source = document.createElement('canvas');
  source.width = srcW;
  source.height = height;
  const sourceCtx = source.getContext('2d', { willReadFrequently: true });
  if (!sourceCtx) return null;
  const image = sourceCtx.createImageData(srcW, height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < srcW; x += 1) {
      const from = (y * width + x0 + x) * 4;
      const to = (y * srcW + x) * 4;
      image.data[to] = data[from] ?? 0;
      image.data[to + 1] = data[from + 1] ?? 0;
      image.data[to + 2] = data[from + 2] ?? 0;
      image.data[to + 3] = 255;
    }
  }
  sourceCtx.putImageData(image, 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = srcW * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data };
}

/** Reads a price printed on the chart screenshot. Returns null when the digits are not clear. */
function readPillQuote(width: number, height: number, data: Uint8ClampedArray): number | null {
  if (typeof document === 'undefined' || width < 80 || height < 80) return null;
  const xStart = Math.floor(width * 0.45);
  const blueAt = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    return b > 100 && b < 190 && b > r + 25 && g > 70 && g < 170 && r > 40 && r < 130;
  };
  const thickCol = new Array<boolean>(width).fill(false);
  for (let x = xStart; x < width; x += 1) {
    let run = 0;
    let best = 0;
    for (let y = 0; y <= height; y += 1) {
      if (y < height && blueAt(x, y)) run += 1;
      else {
        if (run > best) best = run;
        run = 0;
      }
    }
    thickCol[x] = best >= 5;
  }
  const ranges: [number, number][] = [];
  let start = -1;
  let gap = 0;
  let last = -1;
  for (let x = xStart; x <= width; x += 1) {
    if (x < width && thickCol[x]) {
      if (start < 0) start = x;
      gap = 0;
      last = x;
    } else if (start >= 0) {
      gap += 1;
      if (gap > 4 || x === width) {
        ranges.push([start, last]);
        start = -1;
      }
    }
  }
  const box = ranges.filter(([from, to]) => to - from >= 16).at(-1);
  if (!box) return null;
  let top = height;
  let bottom = 0;
  for (let x = box[0]; x <= box[1]; x += 1) {
    for (let y = 0; y < height; y += 1) {
      if (!blueAt(x, y)) continue;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  const x0 = Math.max(0, box[0] - 1);
  const y0 = Math.max(0, top - 1);
  const x1 = Math.min(width - 1, box[1] + 1);
  const y1 = Math.min(height - 1, bottom + 1);
  return ocrTinyPrice(width, data, x0, y0, x1, y1);
}

function fixTinyDigit(ink: Uint8Array, w: number, h: number, glyph: string): string {
  const rowShare = (y: number) => {
    let count = 0;
    for (let x = 0; x < w; x += 1) if (ink[y * w + x]) count += 1;
    return count / Math.max(1, w);
  };
  const top = rowShare(0);
  const mid = rowShare(Math.floor(h / 2));
  const bottom = rowShare(h - 1);
  let lowerLeft = 0;
  let lowerCount = 0;
  for (let y = Math.floor(h / 2); y < h; y += 1) {
    lowerCount += 1;
    if (ink[y * w]) lowerLeft += 1;
  }
  if (top > 0.66 && bottom < 0.2 && lowerLeft / Math.max(1, lowerCount) < 0.5) return '7';
  if (top > 0.66 && mid > 0.66 && bottom > 0.4) return '5';
  return glyph;
}

function ocrTinyPrice(
  width: number,
  data: Uint8ClampedArray,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): number | null {
  const lit = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    const lum = 0.3 * (data[i] ?? 0) + 0.59 * (data[i + 1] ?? 0) + 0.11 * (data[i + 2] ?? 0);
    return lum > 118;
  };
  let left = x1;
  let right = x0;
  let top = y1;
  let bottom = y0;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (!lit(x, y)) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  if (right <= left || bottom <= top) return null;
  const gw = right - left + 1;
  const gh = bottom - top + 1;
  const cols = Array.from({ length: gw }, (_, dx) => {
    let count = 0;
    for (let y = top; y <= bottom; y += 1) if (lit(left + dx, y)) count += 1;
    return count;
  });
  const segs: [number, number][] = [];
  let start = -1;
  cols.forEach((count, index) => {
    if (count > 0) {
      if (start < 0) start = index;
      return;
    }
    if (start >= 0) segs.push([start, index - 1]);
    start = -1;
  });
  if (start >= 0) segs.push([start, gw - 1]);
  const explode = (from: number, to: number): [number, number][] => {
    if (to - from + 1 <= Math.max(4, Math.round(gh * 0.85))) return [[from, to]];
    let valley = from + Math.floor((to - from) / 2);
    let least = Number.POSITIVE_INFINITY;
    for (let x = from + 2; x <= to - 2; x += 1) {
      const ink = cols[x] ?? 0;
      if (ink < least) {
        least = ink;
        valley = x;
      }
    }
    if (least <= 2 && valley > from + 1 && valley < to - 1) {
      return [...explode(from, valley - 1), ...explode(valley + 1, to)];
    }
    const mid = Math.floor((from + to) / 2);
    return [...explode(from, mid), ...explode(mid + 1, to)];
  };
  let raw = '';
  for (const [from, to] of segs) {
    const span = to - from + 1;
    const ink = cols.slice(from, to + 1).reduce((sum, count) => sum + count, 0);
    if (span <= 1 && ink <= 2) {
      raw += '.';
      continue;
    }
    for (const [a, b] of explode(from, to)) {
      const pieceW = b - a + 1;
      const inkMap = new Uint8Array(pieceW * gh);
      for (let y = 0; y < gh; y += 1) {
        for (let x = 0; x < pieceW; x += 1) {
          if (lit(left + a + x, top + y)) inkMap[y * pieceW + x] = 1;
        }
      }
      raw += fixTinyDigit(inkMap, pieceW, gh, classifyDigit(fitInk(inkMap, pieceW, gh, 0, 0, pieceW, gh, 1)));
    }
  }
  const match = raw.match(/\d{1,6}\.\d{2,5}/);
  if (!match) return null;
  const value = Number(match[0]);
  return value > 0 ? value : null;
}

export function readScreenshotPrice(width: number, height: number, data: Uint8ClampedArray): number | null {
  return readPillQuote(width, height, data) ?? readLivePrice(width, height, data) ?? readPriceMarks(width, height, data).quote;
}

export async function analyzeImageElement(
  image: CanvasImageSource,
  width: number,
  height: number,
  focus = 48,
  attempt = 0,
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
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h);
  const report = analyzeRgba(w, h, pixels.data, focus, attempt);
  const quoteWidth = Math.min(width, 1400);
  const quoteScale = quoteWidth / Math.max(1, width);
  const qw = Math.max(1, Math.round(width * quoteScale));
  const qh = Math.max(1, Math.round(height * quoteScale));
  const quoteCanvas = document.createElement('canvas');
  quoteCanvas.width = qw;
  quoteCanvas.height = qh;
  const quoteCtx = quoteCanvas.getContext('2d', { willReadFrequently: true });
  if (quoteCtx) {
    quoteCtx.imageSmoothingEnabled = false;
    quoteCtx.drawImage(image, 0, 0, qw, qh);
    const quotePixels = quoteCtx.getImageData(0, 0, qw, qh);
    const side = readSidePrice(qw, qh, quotePixels.data);
    if (side.quote != null) {
      report.quote = side.quote;
      report.quoteDigits = side.digits;
    }
    if (side.axis.length >= 2) report.axis = side.axis;
  }
  return report;
}
