export type ClubTradeResult = 'win' | 'cover';

export interface ClubTrade {
  id: string;
  symbol: string;
  direction: 'CALL' | 'PUT';
  entryPrice: number;
  timeframe: string;
  result: ClubTradeResult;
  multiplier: number;
  at: string;
}

const KEY = 'damir-club-journal-v1';
const EVENT = 'damir-journal';

function read(): ClubTrade[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ClubTrade[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readClubJournal(): ClubTrade[] {
  return read();
}

export function recordClubTrade(trade: Omit<ClubTrade, 'id' | 'at'> & { at?: string }): ClubTrade {
  const entry: ClubTrade = {
    ...trade,
    id: `tr_${Date.now()}`,
    at: trade.at ?? new Date().toISOString(),
  };
  const next = [entry, ...read()].slice(0, 40);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(EVENT));
  return entry;
}

export function clubJournalStats(items: ClubTrade[]) {
  const wins = items.filter((item) => item.result === 'win').length;
  const covers = items.filter((item) => item.result === 'cover').length;
  const marked = wins + covers;
  return {
    total: items.length,
    wins,
    covers,
    hitRate: marked === 0 ? 0 : Math.round((wins / marked) * 100),
  };
}

export function subscribeClubJournal(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}
