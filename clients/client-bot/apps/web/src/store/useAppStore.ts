import { create } from 'zustand';
import type { Asset, SignalResult, Language, AssetCategory, TradeSettlement, MartingaleMultiplier, SignalStatus } from '../types';
import type { UserProfile, AccessStatus, MarketDataStatus } from '../services/api';
import { glidePrice } from '../utils/smooth-quote';

function storedLanguage(): Language {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (fromUrl === 'en' || fromUrl === 'ru' || fromUrl === 'uk' || fromUrl === 'hi') {
      localStorage.setItem('damir-lang', fromUrl);
      return fromUrl;
    }
    const value = localStorage.getItem('damir-lang');
    if (value === 'en' || value === 'ru' || value === 'uk' || value === 'hi') return value;
  } catch {
    /* private mode */
  }
  return 'uk';
}

function isPlausiblePrice(price: number): boolean {
  return Number.isFinite(price) && price > 0 && price < 1_000_000;
}

function clubPayout(symbol: string, category: string, payout: number): number {
  const name = symbol.toUpperCase();
  if (/BTC|ETH|GOLD|XAU|XAG|OIL/.test(name) || category === 'crypto' || category === 'commodities') return payout;
  if (category === 'forex' || category === 'forex_otc' || name.includes('/')) return 92;
  return payout;
}
export type SignalPhase = 'idle' | 'loading' | 'result' | 'settling' | 'mark' | 'settled';

interface AppState {
  language: Language;
  searchQuery: string;
  assets: Asset[];
  selectedAsset: Asset | null;
  activeCategory: AssetCategory | 'favorite' | 'all';
  selectedTimeframe: string;
  signalPhase: SignalPhase;
  signalResult: SignalResult | null;
  settlement: TradeSettlement | null;
  martingaleMultiplier: MartingaleMultiplier;
  loadingStep: number;
  openSection: string | null;
  selectedIndicatorId: string | null;
  selectedArticleId: string | null;
  showVipModal: boolean;
  userProfile: UserProfile | null;
  accessStatus: AccessStatus | null;
  marketStatus: MarketDataStatus | null;
  wsConnected: boolean;
  signalError: string | null;
  /** Live PO tick during countdown (exit reference). */
  signalCurrentPrice: number | null;
  /** Locked PO entry price when signal was issued (for win/loss vs live exit). */
  signalLockedEntryPrice: number | null;
  signalStatus: SignalStatus | null;

  setLanguage: (lang: Language) => void;
  setSearchQuery: (q: string) => void;
  setAssets: (assets: Asset[]) => void;
  updateAssetPrice: (symbol: string, price: number | null, payout: number, change: number) => void;
  setSelectedAsset: (asset: Asset | null) => void;
  setActiveCategory: (cat: AssetCategory | 'favorite' | 'all') => void;
  setSelectedTimeframe: (tf: string) => void;
  setSignalPhase: (phase: SignalPhase) => void;
  setSignalResult: (result: SignalResult | null) => void;
  /** Atomically start countdown with live price tracking. */
  beginSignalResult: (result: SignalResult) => void;
  setSettlement: (s: TradeSettlement | null) => void;
  setMartingaleMultiplier: (m: MartingaleMultiplier) => void;
  resetSignalSession: () => void;
  setLoadingStep: (step: number) => void;
  toggleSection: (section: string) => void;
  setSelectedIndicatorId: (id: string | null) => void;
  setSelectedArticleId: (id: string | null) => void;
  toggleFavorite: (symbol: string) => void;
  setShowVipModal: (v: boolean) => void;
  setUserProfile: (p: UserProfile | null) => void;
  setAccessStatus: (a: AccessStatus | null) => void;
  setMarketStatus: (m: MarketDataStatus | null) => void;
  setWsConnected: (v: boolean) => void;
  setSignalError: (e: string | null) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  language: storedLanguage(),
  searchQuery: '',
  assets: [],
  selectedAsset: null,
  activeCategory: 'forex_otc',
  selectedTimeframe: '1m',
  signalPhase: 'idle',
  signalResult: null,
  settlement: null,
  martingaleMultiplier: 1,
  loadingStep: 0,
  openSection: 'analysis',
  selectedIndicatorId: null,
  selectedArticleId: null,
  showVipModal: false,
  userProfile: null,
  accessStatus: null,
  marketStatus: null,
  wsConnected: false,
  signalError: null,
  signalCurrentPrice: null,
  signalLockedEntryPrice: null,
  signalStatus: null,

  setLanguage: (language) => {
    try {
      localStorage.setItem('damir-lang', language);
    } catch {
      /* private mode */
    }
    set({ language });
  },
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setAssets: (incoming) =>
    set((state) => {
      const prevBySym = new Map(state.assets.map((a) => [a.symbol, a]));
      return {
        assets: incoming.map((a) => {
          const prev = prevBySym.get(a.symbol);
          const price = a.price != null && isPlausiblePrice(a.price) ? a.price : null;
          const lastKnownPrice =
            a.lastKnownPrice != null && isPlausiblePrice(a.lastKnownPrice) ? a.lastKnownPrice : null;
          const raw = price ?? lastKnownPrice;
          const shown = glidePrice(a.symbol, prev?.price ?? null, raw);
          const change = Number.isFinite(a.change) ? a.change : (prev?.change ?? 0);
          return {
            ...a,
            payout: clubPayout(a.symbol, a.category, a.payout),
            price: shown,
            lastKnownPrice: lastKnownPrice ?? price,
            change,
            favorite: prev?.favorite ?? a.favorite ?? false,
          };
        }),
      };
    }),
  updateAssetPrice: (symbol, price, payout, change) => {
    const pct = Number.isFinite(change) ? Math.round(change * 100) / 100 : 0;
    const raw = price != null && isPlausiblePrice(price) ? price : null;
    const applyPatch = (a: Asset) => {
      if (a.symbol !== symbol) return a;
      const shown = raw == null ? a.price : glidePrice(symbol, a.price, raw);
      return { ...a, payout: clubPayout(symbol, a.category, payout), change: pct, price: shown };
    };
    return set({
      assets: get().assets.map(applyPatch),
      selectedAsset:
        get().selectedAsset?.symbol === symbol
          ? {
              ...get().selectedAsset!,
              payout: clubPayout(symbol, get().selectedAsset!.category, payout),
              change: pct,
              price: raw == null ? get().selectedAsset!.price : glidePrice(symbol, get().selectedAsset!.price, raw),
            }
          : get().selectedAsset,
      signalCurrentPrice:
        price != null &&
        get().signalResult?.symbol === symbol &&
        (get().signalPhase === 'result' || get().signalPhase === 'loading' || get().signalPhase === 'settling')
          ? price
          : get().signalCurrentPrice,
    });
  },
  setSelectedAsset: (selectedAsset) =>
    set({
      selectedAsset,
      signalPhase: 'idle',
      signalResult: null,
      settlement: null,
      martingaleMultiplier: 1,
      signalError: null,
      signalLockedEntryPrice: null,
      signalCurrentPrice: null,
      signalStatus: null,
    }),
  setActiveCategory: (activeCategory) => set({ activeCategory }),
  setSelectedTimeframe: (selectedTimeframe) => set({ selectedTimeframe }),
  setSignalPhase: (signalPhase) => set({ signalPhase }),
  setSignalResult: (signalResult) =>
    set({
      signalResult,
      signalCurrentPrice: signalResult?.entryPrice ?? null,
    }),
  beginSignalResult: (signalResult) =>
    set((state) => ({
      signalResult,
      signalPhase: 'result',
      signalStatus: 'ACTIVE',
      signalCurrentPrice: signalResult.entryPrice,
      signalLockedEntryPrice:
        state.martingaleMultiplier === 1
          ? signalResult.entryPrice
          : state.signalLockedEntryPrice ?? signalResult.entryPrice,
      settlement: null,
    })),
  setSettlement: (settlement) =>
    set({
      settlement,
      signalStatus: settlement?.status ?? null,
    }),
  setMartingaleMultiplier: (martingaleMultiplier) => set({ martingaleMultiplier }),
  resetSignalSession: () =>
    set({
      signalPhase: 'idle',
      signalResult: null,
      settlement: null,
      martingaleMultiplier: 1,
      signalError: null,
      signalLockedEntryPrice: null,
      signalCurrentPrice: null,
      signalStatus: null,
    }),
  setLoadingStep: (loadingStep) => set({ loadingStep }),
  toggleSection: (section) => set({ openSection: get().openSection === section ? null : section }),
  setSelectedIndicatorId: (selectedIndicatorId) => set({ selectedIndicatorId }),
  setSelectedArticleId: (selectedArticleId) => set({ selectedArticleId }),
  toggleFavorite: (symbol) =>
    set({ assets: get().assets.map((a) => (a.symbol === symbol ? { ...a, favorite: !a.favorite } : a)) }),
  setShowVipModal: (showVipModal) => set({ showVipModal }),
  setUserProfile: (userProfile) => set({ userProfile }),
  setAccessStatus: (accessStatus) => set({ accessStatus }),
  setMarketStatus: (marketStatus) => set({ marketStatus }),
  setWsConnected: (wsConnected) => set({ wsConnected }),
  setSignalError: (signalError) => set({ signalError }),
}));
