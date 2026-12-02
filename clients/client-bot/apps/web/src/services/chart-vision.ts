export type ChartDirection = 'BUY' | 'SELL' | 'NO_TRADE';
export type FactorImpact = 'positive' | 'negative' | 'neutral';

export interface ChartFactor {
  title: string;
  result: string;
  detail: string;
  impact: FactorImpact;
}

export interface ChartVisionReport {
  kind: 'visual';
  direction: ChartDirection;
  strength: number | null;
  factors: ChartFactor[];
  overlay: {
    points: { x: number; y: number }[];
    upper: number;
    lower: number;
  };
  summary: string;
}

interface Column {
  x: number;
  y: number;
  n: number;
  span: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Reads candle colors and the visual slope from pixels. Does not invent indicator values. */
export function analyzeRgba(width: number, height: number, data: Uint8ClampedArray): ChartVisionReport {
  const columns = 10;
  const bins: { greenY: number[]; redY: number[]; y: number[] }[] = Array.from({ length: columns }, () => ({
    greenY: [],
    redY: [],
    y: [],
  }));
  let green = 0;
  let red = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const isGreen = g > r + 28 && g > b && g > 50;
      const isRed = r > g + 28 && r > b && r > 50;
      if (!isGreen && !isRed) continue;
      const bin = Math.min(columns - 1, Math.floor((x / width) * columns));
      const bucket = bins[bin];
      if (!bucket) continue;
      bucket.y.push(y);
      if (isGreen) {
        green += 1;
        bucket.greenY.push(y);
      } else {
        red += 1;
        bucket.redY.push(y);
      }
    }
  }

  const colored = green + red;
  const coverage = colored / Math.max(1, width * height);
  const bias = colored === 0 ? 0 : (green - red) / colored;
  const cols: Column[] = bins.flatMap((bin, index) => {
    if (bin.y.length < 8) return [];
    const mean = bin.y.reduce((sum, value) => sum + value, 0) / bin.y.length;
    const min = Math.min(...bin.y);
    const max = Math.max(...bin.y);
    return [{ x: (index + 0.5) / columns, y: mean / height, n: bin.y.length, span: (max - min) / height }];
  });

  let slope = 0;
  if (cols.length >= 3) {
    const meanX = cols.reduce((sum, col) => sum + col.x, 0) / cols.length;
    const meanY = cols.reduce((sum, col) => sum + col.y, 0) / cols.length;
    let num = 0;
    let den = 0;
    for (const col of cols) {
      num += (col.x - meanX) * (col.y - meanY);
      den += (col.x - meanX) ** 2;
    }
    slope = den === 0 ? 0 : num / den;
  }

  const rising = slope < -0.08;
  const falling = slope > 0.08;
  const greenSide = bias > 0.12;
  const redSide = bias < -0.12;
  const enough = coverage >= 0.012 && cols.length >= 4;

  let direction: ChartDirection = 'NO_TRADE';
  if (enough && rising && greenSide) direction = 'BUY';
  else if (enough && falling && redSide) direction = 'SELL';

  const slopeMag = clamp01(Math.abs(slope) / 0.35);
  const colorMag = clamp01(Math.abs(bias));
  const strength = direction === 'NO_TRADE' ? null : Math.round(35 + (0.5 * slopeMag + 0.5 * colorMag) * 50);
  const wickColumns = cols.filter((col) => col.span > 0.45).length;
  const upper = cols.length ? Math.min(...cols.map((col) => col.y)) : 0.2;
  const lower = cols.length ? Math.max(...cols.map((col) => col.y)) : 0.8;

  const slopeText = !enough
    ? 'На фото замало свічкових кольорів, щоб оцінити структуру.'
    : rising
      ? 'Права частина графіка візуально вища за ліву.'
      : falling
        ? 'Права частина графіка візуально нижча за ліву.'
        : 'Нахил між лівою і правою частиною слабкий, рух схожий на боковий.';

  const colorText = colored === 0
    ? 'Зелених і червоних свічок на зображенні не знайдено.'
    : `Зелених пікселів ${Math.round((green / colored) * 100)}%, червоних ${Math.round((red / colored) * 100)}%.`;

  const factors: ChartFactor[] = [
    {
      title: 'Структура ринку',
      result: !enough ? 'Недостатньо даних' : rising ? 'Висхідний нахил' : falling ? 'Низхідний нахил' : 'Боковий рух',
      detail: `${slopeText} Це читання фотографії, не біржова розмітка Higher High чи Lower Low.`,
      impact: !enough ? 'neutral' : (direction === 'BUY' && rising) || (direction === 'SELL' && falling) ? 'positive' : 'neutral',
    },
    {
      title: 'Свічковий колір',
      result: colored === 0 ? 'Не видно' : greenSide ? 'Переважає зелений' : redSide ? 'Переважає червоний' : 'Кольори змішані',
      detail: `${colorText} Окремі формації (поглинання, пін-бар, доджі) з пікселів надійно не класифікуються.`,
      impact: direction === 'BUY' && greenSide ? 'positive' : direction === 'SELL' && redSide ? 'positive' : colored === 0 ? 'negative' : 'neutral',
    },
    {
      title: 'Тіні свічок',
      result: wickColumns >= 3 ? 'Є довгі вертикальні елементи' : 'Тіні не виділені',
      detail: wickColumns >= 3
        ? 'У кількох колонках кольорові пікселі тягнуться вертикально. Це може бути тінню, але тип свічки не названо.'
        : 'Довгі тіні на фото не виділені достатньо чітко, тому висновок на них не спирається.',
      impact: 'neutral',
    },
    {
      title: 'Індикатори',
      result: 'Не розраховані',
      detail: 'EMA, RSI, MACD, Bollinger, Stochastic і ATR потребують свічок OHLC. На фото їхніх значень не зчитано, тому числа не підставлені.',
      impact: 'neutral',
    },
    {
      title: 'Рівні',
      result: 'Лише межі кадру',
      detail: 'Верхня і нижня зони позначені за положенням свічок на зображенні. Це не ціни підтримки й опору: шкала на фото не розпізнана.',
      impact: 'neutral',
    },
    {
      title: 'Висновок',
      result: direction === 'BUY' ? 'Вгору' : direction === 'SELL' ? 'Вниз' : 'Немає підтвердженого входу',
      detail: direction === 'NO_TRADE'
        ? 'Нахил і колір свічок не збіглися або свічок замало. BUY і SELL без двох узгоджених візуальних факторів не ставляться.'
        : 'Напрям поставлено лише там, де візуальний нахил і перевага кольору свічок дивляться в один бік.',
      impact: direction === 'NO_TRADE' ? 'neutral' : 'positive',
    },
  ];

  const summary = direction === 'NO_TRADE'
    ? 'Підтвердженого входу на цьому фото немає.'
    : direction === 'BUY'
      ? 'Візуально графік схиляється вгору, і зелених свічок більше.'
      : 'Візуально графік схиляється вниз, і червоних свічок більше.';

  return {
    kind: 'visual',
    direction,
    strength,
    factors,
    overlay: {
      points: cols.map((col) => ({ x: col.x, y: clamp01(col.y) })),
      upper: clamp01(upper),
      lower: clamp01(lower),
    },
    summary,
  };
}

export async function analyzeImageElement(image: CanvasImageSource, width: number, height: number): Promise<ChartVisionReport> {
  const maxWidth = 280;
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
  return analyzeRgba(w, h, pixels.data);
}
