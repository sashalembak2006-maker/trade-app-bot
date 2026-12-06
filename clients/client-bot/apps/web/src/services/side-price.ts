import { DIGIT_LABELS, DIGIT_PACK } from './digit-samples';

export interface SidePrice {
  quote: number | null;
  digits: number;
  axis: { price: number; y: number }[];
}

interface Glyph {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Mark {
  price: number;
  y: number;
  x: number;
  digits: number;
  pill: boolean;
}

function zone(bits: Uint8Array, w: number, h: number, y0: number, y1: number, x0: number, x1: number): number {
  let ya = Math.trunc(y0 * h);
  let yb = Math.trunc(y1 * h);
  let xa = Math.trunc(x0 * w);
  let xb = Math.trunc(x1 * w);
  ya = Math.max(0, ya);
  yb = Math.min(h, Math.max(yb, ya + 1));
  xa = Math.max(0, xa);
  xb = Math.min(w, Math.max(xb, xa + 1));
  let ink = 0;
  for (let y = ya; y < yb; y += 1) {
    for (let x = xa; x < xb; x += 1) ink += bits[y * w + x] ?? 0;
  }
  return ink / ((yb - ya) * (xb - xa));
}

function holeCenters(bits: Uint8Array, w: number, h: number): number[] {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h || bits[y * w + x] || seen[y * w + x]) return;
    seen[y * w + x] = 1;
    stack.push(y * w + x);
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
  const found: number[] = [];
  const holeSeen = new Uint8Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const start = y * w + x;
      if (bits[start] || seen[start] || holeSeen[start]) continue;
      let n = 0;
      let cy = 0;
      const pile = [start];
      holeSeen[start] = 1;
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
          if (bits[ny * w + nx] || seen[next]) continue;
          holeSeen[next] = 1;
          pile.push(next);
        }
      }
      if (n >= 2) found.push(cy / n / h);
    }
  }
  return found;
}

function profileOf(bits: Uint8Array, w: number, h: number): number[] {
  const holes = holeCenters(bits, w, h);
  const center = holes.length > 0 ? holes.reduce((sum, value) => sum + value, 0) / holes.length : -1;
  const bars = [0.45, 0.55, 0.65, 0.75].map((y) => zone(bits, w, h, y, Math.min(1, y + 0.08), 0, 1));
  return [
    w / h,
    holes.length / 2,
    center,
    zone(bits, w, h, 0, 0.2, 0, 1),
    zone(bits, w, h, 0.8, 1, 0, 1),
    zone(bits, w, h, 0.15, 0.45, 0, 0.4),
    zone(bits, w, h, 0.15, 0.45, 0.6, 1),
    zone(bits, w, h, 0.4, 0.65, 0, 0.4),
    zone(bits, w, h, 0.4, 0.65, 0.6, 1),
    zone(bits, w, h, 0.7, 0.95, 0, 0.4),
    zone(bits, w, h, 0.7, 0.95, 0.6, 1),
    Math.max(...bars),
  ];
}

function nearestDigit(bits: Uint8Array, w: number, h: number): string | null {
  if (w < 2 || h < 6) return null;
  const profile = profileOf(bits, w, h);
  let best = Number.POSITIVE_INFINITY;
  let char = '';
  const count = DIGIT_LABELS.length;
  for (let i = 0; i < count; i += 1) {
    let dist = 0;
    for (let feature = 0; feature < 12; feature += 1) {
      const at = (i * 12 + feature) * 3;
      const raw = Number(DIGIT_PACK.slice(at, at + 3));
      const sample = feature === 2 && raw === 999 ? -1 : raw / 1000;
      const delta = (profile[feature] ?? 0) - sample;
      dist += delta * delta;
    }
    if (dist < best) {
      best = dist;
      char = DIGIT_LABELS[i] ?? '';
    }
  }
  return best < 0.62 ? char : null;
}

function lumaOf(data: Uint8ClampedArray, width: number, x: number, y: number): { luma: number; chroma: number } {
  const i = (y * width + x) * 4;
  const r = data[i] ?? 0;
  const g = data[i + 1] ?? 0;
  const b = data[i + 2] ?? 0;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return { luma: 0.3 * r + 0.59 * g + 0.11 * b, chroma: max - min };
}

function findPill(
  width: number,
  height: number,
  data: Uint8ClampedArray,
): { x0: number; x1: number; y0: number; y1: number } | null {
  const xStart = Math.floor(width * 0.72);
  const yStart = Math.floor(height * 0.04);
  const yEnd = Math.floor(height * 0.94);
  const rows: { y: number; from: number; to: number }[] = [];
  for (let y = yStart; y < yEnd; y += 1) {
    let runFrom = -1;
    let count = 0;
    const closeRun = (to: number) => {
      if (runFrom < 0) return;
      const span = to - runFrom + 1;
      if (count >= 8 && span >= 16) rows.push({ y, from: runFrom, to });
      runFrom = -1;
      count = 0;
    };
    for (let x = xStart; x < width; x += 1) {
      const px = lumaOf(data, width, x, y);
      const on = px.chroma > 26 && px.luma > 28 && px.luma < 235;
      if (on) {
        if (runFrom < 0) runFrom = x;
        count += 1;
      } else if (runFrom >= 0) closeRun(x - 1);
    }
    closeRun(width - 1);
  }
  const bands: { x0: number; x1: number; y0: number; y1: number }[] = [];
  for (const row of rows) {
    let joined: { x0: number; x1: number; y0: number; y1: number } | null = null;
    for (const band of bands) {
      const gap = row.y - band.y1;
      const overlap = Math.min(band.x1, row.to) - Math.max(band.x0, row.from);
      if (gap >= 0 && gap <= 2 && overlap >= 6) joined = band;
    }
    if (!joined) {
      bands.push({ x0: row.from, x1: row.to, y0: row.y, y1: row.y });
    } else {
      joined.y1 = row.y;
      joined.x0 = Math.min(joined.x0, row.from);
      joined.x1 = Math.max(joined.x1, row.to);
    }
  }
  const maxH = Math.max(64, height * 0.16);
  let chosen: { x0: number; x1: number; y0: number; y1: number } | null = null;
  let score = 0;
  for (const band of bands) {
    const w = band.x1 - band.x0 + 1;
    const h = band.y1 - band.y0 + 1;
    if (h < 8 || h > maxH || w < h * 1.45 || band.x1 < width * 0.72) continue;
    let bright = 0;
    for (let y = band.y0; y <= band.y1; y += 2) {
      for (let x = band.x0; x <= band.x1; x += 2) {
        const px = lumaOf(data, width, x, y);
        if (px.luma > 168 && px.chroma < 55) bright += 1;
      }
    }
    if (bright < 4) continue;
    const next = w + bright * 3 + band.x1 / width;
    if (next > score) {
      score = next;
      chosen = band;
    }
  }
  return chosen;
}

function tightBits(
  data: Uint8ClampedArray,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { bits: Uint8Array; w: number; h: number } | null {
  const lumas: number[] = [];
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) lumas.push(lumaOf(data, width, x, y).luma);
  }
  if (lumas.length < 8) return null;
  lumas.sort((a, b) => a - b);
  const lo = lumas[Math.floor(lumas.length * 0.3)] ?? 0;
  const hi = lumas[Math.floor(lumas.length * 0.86)] ?? 0;
  if (hi - lo < 22) return null;
  const cut = (lo + hi) / 2;
  let minX = x1;
  let maxX = x0;
  let minY = y1;
  let maxY = y0;
  const hits: [number, number][] = [];
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const px = lumaOf(data, width, x, y);
      if (px.luma < cut || px.chroma > 80) continue;
      hits.push([x, y]);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (hits.length < 6 || maxX < minX || maxY < minY) return null;
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const bits = new Uint8Array(w * h);
  hits.forEach(([x, y]) => {
    bits[(y - minY) * w + (x - minX)] = 1;
  });
  return { bits, w, h };
}

function collectGlyphs(
  width: number,
  height: number,
  data: Uint8ClampedArray,
  pill: { x0: number; x1: number; y0: number; y1: number } | null,
): Glyph[] {
  const xStart = Math.max(0, Math.floor(Math.min(width * 0.58, (pill?.x0 ?? width) - 4)));
  const y0 = Math.floor(height * 0.03);
  const y1 = Math.floor(height * 0.95);
  const ink = new Uint8Array(width * height);
  const inPill = (x: number, y: number) => pill != null && x >= pill.x0 - 3 && x <= pill.x1 + 3 && y >= pill.y0 - 3 && y <= pill.y1 + 3;
  for (let y = y0; y <= y1; y += 1) {
    for (let x = xStart; x < width; x += 1) {
      const px = lumaOf(data, width, x, y);
      const gate = inPill(x, y) ? 150 : 112;
      if (px.chroma < 62 && px.luma > gate) ink[y * width + x] = 1;
    }
  }
  const seen = new Uint8Array(width * height);
  const glyphs: Glyph[] = [];
  const stack: number[] = [];
  for (let y = y0; y <= y1; y += 1) {
    for (let x = xStart; x < width; x += 1) {
      const start = y * width + x;
      if (!ink[start] || seen[start]) continue;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let count = 0;
      stack.push(start);
      seen[start] = 1;
      let overflow = false;
      while (stack.length > 0) {
        const index = stack.pop() ?? 0;
        const cx = index % width;
        const cy = (index - cx) / width;
        count += 1;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        if (count > 2500) {
          overflow = true;
          break;
        }
        for (const next of [index - 1, index + 1, index - width, index + width]) {
          if (next < 0 || next >= ink.length || seen[next] || !ink[next]) continue;
          const nx = next % width;
          if (nx < xStart) continue;
          seen[next] = 1;
          stack.push(next);
        }
      }
      const w = maxX - minX + 1;
      const h = maxY - minY + 1;
      const dot = w <= 7 && h <= 7 && count >= 2 && count <= 40;
      if (overflow || (!dot && (count < 6 || h < 6)) || h > height * 0.12 || w > width * 0.28) continue;
      if (!dot && h <= 3 && w > h * 3) continue;
      glyphs.push({ x: minX, y: minY, w, h });
    }
  }
  return glyphs;
}

function splitWide(inkReady: (x: number) => number, x0: number, x1: number, h: number): [number, number][] {
  const span = x1 - x0 + 1;
  if (span < Math.max(4, h * 0.82)) return [[x0, x1]];
  let valley = -1;
  let least = Number.POSITIVE_INFINITY;
  const from = x0 + Math.max(2, Math.floor(span * 0.22));
  const to = x1 - Math.max(2, Math.floor(span * 0.22));
  for (let x = from; x <= to; x += 1) {
    const ink = inkReady(x);
    if (ink < least) {
      least = ink;
      valley = x;
    }
  }
  if (valley < 0 || least > Math.max(2, Math.floor(h * 0.28))) return [[x0, x1]];
  return [...splitWide(inkReady, x0, valley - 1, h), ...splitWide(inkReady, valley + 1, x1, h)];
}

function columnInk(
  data: Uint8ClampedArray,
  width: number,
  glyph: Glyph,
): (x: number) => number {
  return (x: number) => {
    let count = 0;
    for (let y = glyph.y; y < glyph.y + glyph.h; y += 1) {
      const px = lumaOf(data, width, x, y);
      if (px.luma > 120 && px.chroma < 70) count += 1;
    }
    return count;
  };
}

function parseCluster(
  data: Uint8ClampedArray,
  width: number,
  glyphs: Glyph[],
): { price: number; digits: number; y: number; x: number } | null {
  if (glyphs.length === 0) return null;
  const ordered = [...glyphs].sort((a, b) => a.x - b.x);
  const heights = ordered.map((glyph) => glyph.h).sort((a, b) => a - b);
  const median = heights[Math.floor(heights.length / 2)] ?? 0;
  if (median < 7) return null;
  let raw = '';
  for (const glyph of ordered) {
    const dot = glyph.h < median * 0.48 && glyph.w < median * 0.55;
    if (dot) {
      raw += '.';
      continue;
    }
    const pieces = splitWide(columnInk(data, width, glyph), glyph.x, glyph.x + glyph.w - 1, glyph.h);
    for (const [left, right] of pieces) {
      if (right - left < 2) continue;
      const fitted = tightBits(data, width, left, glyph.y, right, glyph.y + glyph.h - 1);
      if (!fitted) {
        if (glyph.h < median * 0.6 || right - left < median * 0.35) continue;
        return null;
      }
      if (fitted.w / fitted.h < 0.22 && fitted.h > median * 0.6) {
        raw += '1';
        continue;
      }
      const char = nearestDigit(fitted.bits, fitted.w, fitted.h);
      if (!char) return null;
      raw += char;
    }
  }
  const match = raw.match(/\d{1,6}[.,]\d{1,6}/);
  if (!match) return null;
  const value = Number(match[0].replace(',', '.'));
  if (!(value > 0)) return null;
  const digits = match[0].split(/[.,]/)[1]?.length ?? 0;
  const y = ordered.reduce((sum, glyph) => sum + glyph.y + glyph.h / 2, 0) / ordered.length;
  const x = Math.max(...ordered.map((glyph) => glyph.x + glyph.w));
  return { price: value, digits, y, x };
}

function clustersOf(glyphs: Glyph[]): Glyph[][] {
  const ordered = [...glyphs].sort((a, b) => a.x - b.x || a.y - b.y);
  const lines: Glyph[][] = [];
  for (const glyph of ordered) {
    const line = lines.find((items) => items.some((item) => {
      const shared = Math.min(item.y + item.h, glyph.y + glyph.h) - Math.max(item.y, glyph.y);
      return shared > Math.min(item.h, glyph.h) * 0.45;
    }));
    if (line) line.push(glyph);
    else lines.push([glyph]);
  }
  const groups: Glyph[][] = [];
  for (const line of lines) {
    line.sort((a, b) => a.x - b.x);
    const heights = line.map((glyph) => glyph.h).sort((a, b) => a - b);
    const median = heights[Math.floor(heights.length / 2)] ?? 8;
    let group: Glyph[] = [];
    line.forEach((glyph) => {
      const previous = group[group.length - 1];
      const gap = previous ? glyph.x - (previous.x + previous.w) : 0;
      if (previous && gap > median * 0.65) {
        groups.push(group);
        group = [];
      }
      group.push(glyph);
    });
    if (group.length > 0) groups.push(group);
  }
  return groups;
}

function fitScale(marks: Mark[]): { a: number; b: number; digits: number } | null {
  const pool = marks.filter((mark) => !mark.pill);
  if (pool.length < 2) return null;
  let best: Mark[] | null = null;
  for (let i = 0; i < pool.length; i += 1) {
    for (let j = i + 1; j < pool.length; j += 1) {
      const first = pool[i];
      const second = pool[j];
      if (!first || !second) continue;
      const dy = second.y - first.y;
      if (Math.abs(dy) < 0.015) continue;
      const slope = (second.price - first.price) / dy;
      if (!(slope < 0)) continue;
      const intercept = first.price - slope * first.y;
      const inliers = pool.filter((mark) => Math.abs(mark.price - (intercept + slope * mark.y)) <= Math.max(Math.abs(slope) * 0.02, 10 ** -Math.min(mark.digits, 6)));
      if (!best || inliers.length > best.length) best = inliers;
    }
  }
  if (!best || best.length < 2) return null;
  const meanY = best.reduce((sum, mark) => sum + mark.y, 0) / best.length;
  const meanP = best.reduce((sum, mark) => sum + mark.price, 0) / best.length;
  let num = 0;
  let den = 0;
  best.forEach((mark) => {
    num += (mark.y - meanY) * (mark.price - meanP);
    den += (mark.y - meanY) ** 2;
  });
  if (!(den > 0)) return null;
  const b = num / den;
  if (!(b < 0)) return null;
  const counts = new Map<number, number>();
  best.forEach((mark) => counts.set(mark.digits, (counts.get(mark.digits) ?? 0) + 1));
  const digits = [...counts.entries()].sort((a, b2) => b2[1] - a[1])[0]?.[0] ?? 2;
  return { a: meanP - b * meanY, b, digits };
}

function roundDigits(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Prices printed on one chart sit close together. A stray number from another panel does not. */
function agreeingPrices(marks: Mark[]): Mark[] {
  let best: Mark[] = [];
  for (const seed of marks) {
    const group = marks.filter((mark) => {
      const scale = Math.max(Math.abs(mark.price), Math.abs(seed.price), 1e-9);
      return Math.abs(mark.price - seed.price) / scale <= 0.02;
    });
    const groupHasTag = group.some((mark) => mark.pill);
    const bestHasTag = best.some((mark) => mark.pill);
    if (group.length > best.length || (group.length === best.length && groupHasTag && !bestHasTag)) best = group;
  }
  return best;
}

function readOnce(width: number, height: number, data: Uint8ClampedArray): SidePrice {
  const empty = { quote: null, digits: 0, axis: [] as { price: number; y: number }[] };
  if (width < 80 || height < 80) return empty;
  const pill = findPill(width, height, data);
  const groups = clustersOf(collectGlyphs(width, height, data, pill));
  const marks: Mark[] = [];
  for (const group of groups) {
    const parsed = parseCluster(data, width, group);
    if (!parsed) continue;
    const y = parsed.y / height;
    const onPill = pill != null && parsed.y >= pill.y0 - 4 && parsed.y <= pill.y1 + 4 && parsed.x >= pill.x0 - 8 && parsed.x <= pill.x1 + 8;
    marks.push({ price: parsed.price, y, x: parsed.x / width, digits: parsed.digits, pill: onPill });
  }
  const family = agreeingPrices(marks);
  const fit = fitScale(family);
  const axis = (fit ? family.filter((mark) => !mark.pill && Math.abs(mark.price - (fit.a + fit.b * mark.y)) <= Math.max(Math.abs(fit.b) * 0.02, 10 ** -mark.digits)) : family.filter((mark) => !mark.pill))
    .map((mark) => ({ price: mark.price, y: mark.y }));
  const onTag = family.filter((mark) => mark.pill).sort((a, b) => b.digits - a.digits || b.x - a.x)[0];
  const rightmost = [...family].sort((a, b) => b.x - a.x || b.digits - a.digits)[0];
  const live = onTag ?? rightmost;
  if (live) return { quote: live.price, digits: live.digits, axis };
  if (pill && fit) {
    const y = ((pill.y0 + pill.y1) / 2) / height;
    return { quote: roundDigits(fit.a + fit.b * y, fit.digits), digits: fit.digits, axis };
  }
  return { quote: null, digits: 0, axis };
}

function zoomRight(
  width: number,
  height: number,
  data: Uint8ClampedArray,
  scale: number,
): { width: number; height: number; data: Uint8ClampedArray } | null {
  const x0 = Math.floor(width * 0.46);
  const srcW = width - x0;
  if (srcW < 20) return null;
  const outW = Math.round(srcW * scale);
  const outH = Math.round(height * scale);
  if (outW * outH > 8_000_000) return null;
  const out = new Uint8ClampedArray(outW * outH * 4);
  const at = (x: number, y: number) => {
    const sx = Math.max(0, Math.min(width - 1, x));
    const sy = Math.max(0, Math.min(height - 1, y));
    const i = (sy * width + sx) * 4;
    return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0] as const;
  };
  for (let y = 0; y < outH; y += 1) {
    const sy = (y + 0.5) / scale - 0.5;
    const y1 = Math.floor(sy);
    const ty = sy - y1;
    for (let x = 0; x < outW; x += 1) {
      const sx = x0 + (x + 0.5) / scale - 0.5;
      const x1 = Math.floor(sx);
      const tx = sx - x1;
      const a = at(x1, y1);
      const b = at(x1 + 1, y1);
      const c = at(x1, y1 + 1);
      const d = at(x1 + 1, y1 + 1);
      const to = (y * outW + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        const top = (a[channel] ?? 0) * (1 - tx) + (b[channel] ?? 0) * tx;
        const bottom = (c[channel] ?? 0) * (1 - tx) + (d[channel] ?? 0) * tx;
        out[to + channel] = Math.round(top * (1 - ty) + bottom * ty);
      }
      out[to + 3] = 255;
    }
  }
  return { width: outW, height: outH, data: out };
}

/** The live price is the colored label on the right side of the chart. */
export function readSidePrice(width: number, height: number, data: Uint8ClampedArray, scaled = false): SidePrice {
  const first = readOnce(width, height, data);
  if (first.quote != null || scaled) return first;
  for (const scale of [2, 3]) {
    const closer = zoomRight(width, height, data, scale);
    if (!closer) continue;
    const again = readOnce(closer.width, closer.height, closer.data);
    if (again.quote != null) return again;
  }
  return first;
}
