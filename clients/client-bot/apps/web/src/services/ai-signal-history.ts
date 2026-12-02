import type { ChartDirection } from './chart-vision';

export interface SavedChartAnalysis {
  id: string;
  asset: string;
  timeframe: string;
  direction: ChartDirection | null;
  strength: number | null;
  expiration: string;
  summary: string;
  at: string;
  thumb: string;
}

const KEY = 'damir-ai-signals-v2';

export function readChartHistory(): SavedChartAnalysis[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedChartAnalysis[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChartAnalysis(entry: Omit<SavedChartAnalysis, 'id'>): SavedChartAnalysis[] {
  const next = [{ ...entry, id: `ai_${Date.now()}` }, ...readChartHistory()].slice(0, 12);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    const slim = next.map((item) => ({ ...item, thumb: '' }));
    try {
      localStorage.setItem(KEY, JSON.stringify(slim));
    } catch {
      /* storage full */
    }
  }
  return readChartHistory();
}
