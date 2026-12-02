import { noteTradeXp } from './academy';

export type ClubTradeResult = 'win' | 'cover' | 'loss';

export interface ClubTrade {
  id: string;
  symbol: string;
  direction: 'CALL' | 'PUT';
  entryPrice: number;
  timeframe: string;
  result: ClubTradeResult;
  multiplier: number;
  at: string;
  expiration?: string;
  signaledAt?: string;
  covers?: number;
  analysisId?: string;
  priceKnown?: boolean;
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
  if (trade.analysisId && (trade.result === 'win' || trade.result === 'loss')) {
    const saved = read().find((item) => item.analysisId === trade.analysisId && (item.result === 'win' || item.result === 'loss'));
    if (saved) return saved;
  }
  const entry: ClubTrade = {
    ...trade,
    id: `tr_${Date.now()}`,
    at: trade.at ?? new Date().toISOString(),
  };
  const next = [entry, ...read()].slice(0, 200);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
  if (entry.result === 'win' || entry.result === 'loss') {
    noteTradeXp(entry.analysisId || entry.id, entry.result);
  }
  window.dispatchEvent(new Event(EVENT));
  return entry;
}

function pragueDay(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Prague',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export type JournalPeriod = 'today' | 'yesterday' | 'all';

export function clubJournalStats(items: ClubTrade[]) {
  const wins = items.filter((item) => item.result === 'win').length;
  const covers = items.reduce((sum, item) => sum + (item.result === 'cover' ? 1 : item.covers ?? 0), 0);
  const losses = items.filter((item) => item.result === 'loss').length;
  const closed = wins + losses;
  return {
    total: items.length,
    wins,
    covers,
    losses,
    closed,
    hitRate: closed === 0 ? 0 : Math.round((wins / closed) * 100),
  };
}

export function journalForPeriod(items: ClubTrade[], period: JournalPeriod): ClubTrade[] {
  if (period === 'all') return items;
  const today = pragueDay(new Date().toISOString());
  const yesterday = pragueDay(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  const key = period === 'today' ? today : yesterday;
  return items.filter((item) => pragueDay(item.at) === key);
}

export function subscribeClubJournal(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}
