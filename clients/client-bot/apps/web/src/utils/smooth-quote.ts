/** Largest visual step between two paints, so a quote creeps instead of leaping. */
export function glidePrice(
  symbol: string,
  previous: number | null | undefined,
  next: number | null | undefined,
): number | null {
  if (next == null || !Number.isFinite(next) || next <= 0) {
    return previous != null && Number.isFinite(previous) && previous > 0 ? previous : null;
  }
  if (previous == null || !Number.isFinite(previous) || previous <= 0) return roundQuote(next, next);
  const cap = stepCap(symbol, previous);
  const delta = next - previous;
  const stepped = Math.abs(delta) <= cap ? next : previous + Math.sign(delta) * cap;
  return roundQuote(stepped, previous);
}

function stepCap(symbol: string, price: number): number {
  const name = symbol.toUpperCase();
  if (name.includes('BTC')) return Math.max(price * 0.00004, 0.8);
  if (name.includes('ETH')) return Math.max(price * 0.00005, 0.04);
  if (name.includes('XAU') || name.includes('GOLD')) return 0.05;
  if (name.includes('XAG') || name.includes('SILVER')) return 0.004;
  if (name.includes('JPY')) return 0.008;
  if (price >= 1000) return price * 0.00004;
  if (price >= 50) return price * 0.00005;
  return Math.max(price * 0.00003, 0.00001);
}

function roundQuote(value: number, sample: number): number {
  const digits = sample >= 1000 ? 2 : sample >= 50 ? 3 : 5;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
