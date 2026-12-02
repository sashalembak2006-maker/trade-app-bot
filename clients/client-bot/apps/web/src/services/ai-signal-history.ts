export interface SavedMarketSignal {
  id: string;
  asset: string;
  timeframe: string;
  expiration: string;
  direction: 'BUY' | 'SELL';
  strength: number;
  summary: string;
  at: string;
}

const KEY = 'damir-ai-terminal-v1';

export function readChartHistory(): SavedMarketSignal[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedMarketSignal[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChartAnalysis(entry: Omit<SavedMarketSignal, 'id'>): SavedMarketSignal[] {
  const next = [{ ...entry, id: `ai_${Date.now()}` }, ...readChartHistory()].slice(0, 12);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full */
  }
  return readChartHistory();
}
