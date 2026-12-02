import { calculateEMA, calculateMACD, calculateRSI } from './indicators.js';
import type { OhlcBar } from '../market/ohlc.js';

export type BinarySide = 'BUY' | 'SELL';
export type FactorImpact = 'positive' | 'negative' | 'neutral';

export interface BinaryFactor {
  title: string;
  result: string;
  detail: string;
  impact: FactorImpact;
}

export interface BinaryReading {
  ok: true;
  direction: BinarySide;
  strength: number;
  weak: boolean;
  summary: string;
  factors: BinaryFactor[];
}

export interface BinaryNeedMore {
  ok: false;
  reason: string;
}

const MIN_BARS = 35;

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function last<T>(values: T[]): T | undefined {
  return values[values.length - 1];
}

function priceDigits(price: number): number {
  if (price >= 1000) return 2;
  if (price >= 50) return 3;
  if (price >= 5) return 4;
  return 5;
}

function fmt(price: number): string {
  return price.toFixed(priceDigits(price));
}

function impact(lean: BinarySide | null, direction: BinarySide): FactorImpact {
  if (!lean) return 'neutral';
  return lean === direction ? 'positive' : 'negative';
}

function stochastic(bars: OhlcBar[], period = 14): number | null {
  if (bars.length < period) return null;
  const slice = bars.slice(-period);
  const low = Math.min(...slice.map((bar) => bar.low));
  const high = Math.max(...slice.map((bar) => bar.high));
  if (high === low) return null;
  const close = slice[slice.length - 1]?.close;
  if (close == null) return null;
  return ((close - low) / (high - low)) * 100;
}

function atr(bars: OhlcBar[], period = 14): number | null {
  if (bars.length < period + 1) return null;
  const ranges: number[] = [];
  for (let i = bars.length - period; i < bars.length; i += 1) {
    const current = bars[i];
    const prev = bars[i - 1];
    if (!current || !prev) continue;
    ranges.push(Math.max(current.high - current.low, Math.abs(current.high - prev.close), Math.abs(current.low - prev.close)));
  }
  return ranges.length === 0 ? null : average(ranges);
}

/** Reads direction from real OHLC bars. Missing indicators stay out of the vote. */
export function readBinarySignal(bars: OhlcBar[]): BinaryReading | BinaryNeedMore {
  if (bars.length < MIN_BARS) {
    return {
      ok: false,
      reason: `Для розрахунку EMA, RSI і MACD потрібно щонайменше ${MIN_BARS} свічок. Зараз є ${bars.length}.`,
    };
  }

  const closes = bars.map((bar) => bar.close);
  const ema9 = last(calculateEMA(closes, 9));
  const ema21 = last(calculateEMA(closes, 21));
  const ema50 = bars.length >= 50 ? last(calculateEMA(closes, 50)) : null;
  const ema200 = bars.length >= 200 ? last(calculateEMA(closes, 200)) : null;
  const rsi = calculateRSI(closes, 14);
  const macd = calculateMACD(closes);
  const stoch = stochastic(bars);
  const range = atr(bars);
  const price = last(closes) ?? 0;

  const half = Math.floor(bars.length / 2);
  const left = bars.slice(0, half);
  const right = bars.slice(half);
  const step = Math.max((range ?? Math.abs(price) * 0.0002) * 0.2, Math.abs(price) * 0.00002);
  const higherHigh = Math.max(...right.map((bar) => bar.high)) > Math.max(...left.map((bar) => bar.high)) + step;
  const higherLow = Math.min(...right.map((bar) => bar.low)) > Math.min(...left.map((bar) => bar.low)) + step;
  const lowerHigh = Math.max(...right.map((bar) => bar.high)) < Math.max(...left.map((bar) => bar.high)) - step;
  const lowerLow = Math.min(...right.map((bar) => bar.low)) < Math.min(...left.map((bar) => bar.low)) - step;
  const structure: BinarySide | null = higherHigh && higherLow ? 'BUY' : lowerHigh && lowerLow ? 'SELL' : null;

  const recentCloses = closes.slice(-8);
  const slope = (recentCloses[recentCloses.length - 1] ?? 0) - (recentCloses[0] ?? 0);
  const trend: BinarySide | null = slope > step ? 'BUY' : slope < -step ? 'SELL' : null;

  const lastBar = bars[bars.length - 1];
  const prevBar = bars[bars.length - 2];
  if (!lastBar || !prevBar || ema9 == null || ema21 == null) {
    return { ok: false, reason: 'Свічки ще не зібрані.' };
  }
  const bull = lastBar.close >= lastBar.open;
  const prevBull = prevBar.close >= prevBar.open;
  const span = lastBar.high - lastBar.low;
  const body = Math.abs(lastBar.close - lastBar.open);
  const upper = lastBar.high - Math.max(lastBar.open, lastBar.close);
  const lower = Math.min(lastBar.open, lastBar.close) - lastBar.low;
  const bullEngulf = bull && !prevBull && lastBar.open <= prevBar.close && lastBar.close >= prevBar.open;
  const bearEngulf = !bull && prevBull && lastBar.open >= prevBar.close && lastBar.close <= prevBar.open;
  const bullPin = span > 0 && lower / span >= 0.55 && body / span <= 0.35;
  const bearPin = span > 0 && upper / span >= 0.55 && body / span <= 0.35;
  const candleVote: BinarySide | null = bullEngulf || bullPin ? 'BUY' : bearEngulf || bearPin ? 'SELL' : null;

  const emaLean: BinarySide | null = ema9 > ema21 && (ema50 == null || ema21 >= ema50) ? 'BUY' : ema9 < ema21 && (ema50 == null || ema21 <= ema50) ? 'SELL' : null;
  const rsiLean: BinarySide | null = rsi >= 55 && rsi <= 70 ? 'BUY' : rsi <= 45 && rsi >= 30 ? 'SELL' : null;
  const macdLean: BinarySide | null = macd.macd > macd.signal ? 'BUY' : macd.macd < macd.signal ? 'SELL' : null;

  const support = Math.min(...bars.slice(-20).map((bar) => bar.low));
  const resistance = Math.max(...bars.slice(-20).map((bar) => bar.high));
  const nearSupport = range != null && lastBar.low <= support + range * 0.25 && lastBar.close > lastBar.open;
  const nearResistance = range != null && lastBar.high >= resistance - range * 0.25 && lastBar.close < lastBar.open;
  const levelLean: BinarySide | null = nearSupport ? 'BUY' : nearResistance ? 'SELL' : null;

  const recentBodies = bars.slice(-3).map((bar) => Math.abs(bar.close - bar.open));
  const olderBodies = bars.slice(-13, -3).map((bar) => Math.abs(bar.close - bar.open));
  const expanding = olderBodies.length > 0 && average(recentBodies) > average(olderBodies) * 1.2;
  const upCloses = bars.slice(-3).filter((bar) => bar.close >= bar.open).length;
  const impulse: BinarySide | null = expanding ? (upCloses >= 2 ? 'BUY' : upCloses === 0 ? 'SELL' : null) : null;

  const votes = [trend, structure, candleVote, emaLean, rsiLean, macdLean, levelLean, impulse].filter((vote): vote is BinarySide => vote != null);
  const buyVotes = votes.filter((vote) => vote === 'BUY').length;
  const sellVotes = votes.filter((vote) => vote === 'SELL').length;
  let direction: BinarySide;
  if (buyVotes > sellVotes) direction = 'BUY';
  else if (sellVotes > buyVotes) direction = 'SELL';
  else if (emaLean) direction = emaLean;
  else direction = bull ? 'BUY' : 'SELL';
  const weak = votes.length < 3 || Math.abs(buyVotes - sellVotes) <= 1;
  const share = votes.length === 0 ? 0.5 : Math.max(buyVotes, sellVotes) / votes.length;
  const strength = Math.max(28, Math.min(86, Math.round(30 + share * 42 + (Math.abs(buyVotes - sellVotes) >= 3 ? 8 : 0))));
  const side = direction === 'BUY' ? 'ВГОРУ' : 'ВНИЗ';

  const wickText = span === 0
    ? 'У останній свічці один тік, тому тіні не розкриті і в напрям не входять.'
    : bullPin
      ? 'Нижня тінь довша за тіло, закриття повернулося вгору. Це підтримує ВГОРУ.'
      : bearPin
        ? 'Верхня тінь довша за тіло, закриття повернулося вниз. Це підтримує ВНИЗ.'
        : 'Окрема тінь не відхиляє ціну сильніше за тіло свічки.';

  const factors: BinaryFactor[] = [
    {
      title: 'Структура ринку',
      result: structure === 'BUY' ? 'Higher High і Higher Low' : structure === 'SELL' ? 'Lower High і Lower Low' : 'Без єдиної структури',
      detail: structure === 'BUY'
        ? 'Права половина графіка тримає і вищий максимум, і вищий мінімум. Це підтримує ВГОРУ.'
        : structure === 'SELL'
          ? 'Права половина графіка тримає і нижчий максимум, і нижчий мінімум. Це підтримує ВНИЗ.'
          : 'Максимуми і мінімуми двох половин графіка не вишикувані в один бік.',
      impact: impact(structure, direction),
    },
    {
      title: 'Поточний тренд',
      result: trend === 'BUY' ? 'Висхідний' : trend === 'SELL' ? 'Низхідний' : 'Боковий',
      detail: trend === 'BUY'
        ? `Останні закриття піднялися до ${fmt(price)}. Короткий тренд підтримує ВГОРУ.`
        : trend === 'SELL'
          ? `Останні закриття опустилися до ${fmt(price)}. Короткий тренд підтримує ВНИЗ.`
          : `Останні закриття біля ${fmt(price)} майже без нахилу.`,
      impact: impact(trend, direction),
    },
    {
      title: 'Свічкові формації',
      result: bullEngulf ? 'Висхідне поглинання' : bearEngulf ? 'Низхідне поглинання' : bullPin ? 'Відбій знизу' : bearPin ? 'Відбій зверху' : 'Без формації',
      detail: bullEngulf
        ? 'Остання висхідна свічка перекрила тіло попередньої низхідної. Це підтримує ВГОРУ.'
        : bearEngulf
          ? 'Остання низхідна свічка перекрила тіло попередньої висхідної. Це підтримує ВНИЗ.'
          : 'Поглинання на останніх двох свічках немає.',
      impact: impact(candleVote, direction),
    },
    {
      title: 'Аналіз тіней',
      result: span === 0 ? 'Тіні не розкриті' : bullPin ? 'Довга нижня тінь' : bearPin ? 'Довга верхня тінь' : 'Звичайні тіні',
      detail: wickText,
      impact: span === 0 ? 'neutral' : impact(bullPin ? 'BUY' : bearPin ? 'SELL' : null, direction),
    },
    {
      title: 'EMA',
      result: emaLean === 'BUY' ? 'Середні вгору' : emaLean === 'SELL' ? 'Середні вниз' : 'Середні переплетені',
      detail: `EMA 9 ${fmt(ema9)}, EMA 21 ${fmt(ema21)}${ema50 != null ? `, EMA 50 ${fmt(ema50)}` : ''}${ema200 != null ? `, EMA 200 ${fmt(ema200)}` : '. EMA 200 ще немає: замало свічок'}. ${emaLean === 'BUY' ? 'Короткі середні вище довших, це підтримує ВГОРУ.' : emaLean === 'SELL' ? 'Короткі середні нижче довших, це підтримує ВНИЗ.' : 'Порядок середніх не дає окремого голосу.'}`,
      impact: impact(emaLean, direction),
    },
    {
      title: 'RSI',
      result: rsi.toFixed(1),
      detail: rsiLean === 'BUY'
        ? `RSI 14 дорівнює ${rsi.toFixed(1)} і лежить у зоні покупців. Це підтримує ВГОРУ.`
        : rsiLean === 'SELL'
          ? `RSI 14 дорівнює ${rsi.toFixed(1)} і лежить у зоні продавців. Це підтримує ВНИЗ.`
          : `RSI 14 дорівнює ${rsi.toFixed(1)}. Значення крайнє або нейтральне, тому RSI не голосує.`,
      impact: impact(rsiLean, direction),
    },
    {
      title: 'MACD',
      result: macdLean === 'BUY' ? 'Імпульс вгору' : macdLean === 'SELL' ? 'Імпульс вниз' : 'Лінії разом',
      detail: macdLean === 'BUY'
        ? 'Лінія MACD вище сигнальної. Імпульс підтримує ВГОРУ.'
        : macdLean === 'SELL'
          ? 'Лінія MACD нижче сигнальної. Імпульс підтримує ВНИЗ.'
          : 'Лінія MACD і сигнальна майже збігаються.',
      impact: impact(macdLean, direction),
    },
    {
      title: 'Підтримка та опір',
      result: `${fmt(support)} / ${fmt(resistance)}`,
      detail: levelLean === 'BUY'
        ? `Ціна торкнулася підтримки ${fmt(support)} і закрилася вище. Реакція підтримує ВГОРУ.`
        : levelLean === 'SELL'
          ? `Ціна торкнулася опору ${fmt(resistance)} і закрилася нижче. Реакція підтримує ВНИЗ.`
          : `Підтримка ${fmt(support)}, опір ${fmt(resistance)}. Остання свічка не відбилася від цих меж.`,
      impact: impact(levelLean, direction),
    },
    {
      title: 'Імпульс покупців і продавців',
      result: impulse === 'BUY' ? 'Покупці сильніші' : impulse === 'SELL' ? 'Продавці сильніші' : 'Без прискорення',
      detail: `${impulse === 'BUY' ? 'Тіла останніх свічок більші і закриваються вгору. Це підтримує ВГОРУ.' : impulse === 'SELL' ? 'Тіла останніх свічок більші і закриваються вниз. Це підтримує ВНИЗ.' : 'Тіла останніх свічок не ширші за попередні.'}${stoch == null ? '' : ` Stochastic ${stoch.toFixed(0)} враховано як положення ціни в діапазоні, окремим голосом не стоїть.`}`,
      impact: impact(impulse, direction),
    },
    {
      title: 'Основна причина напрямку',
      result: side,
      detail: `Напрям ${side} зібрано з ${Math.max(buyVotes, sellVotes)} узгоджених факторів із ${votes.length || 1}. ${weak ? 'Перевага невелика.' : 'Фактори здебільшого дивляться в один бік.'} Оцінка сили не є ймовірністю прибутку.`,
      impact: 'positive',
    },
  ];

  return {
    ok: true,
    direction,
    strength: weak ? Math.min(strength, 48) : strength,
    weak,
    summary: weak ? `Перевага в бік ${side} слабка.` : `Сукупність факторів дає перевагу ${side}.`,
    factors,
  };
}
