import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { isPlausibleAssetPrice } from '../utils/price-validation';
import { glidePrice } from '../utils/smooth-quote';

/** Poll /api/ticks and glide the quote so a single print cannot leap. */
export function useAssetTickPrice(
  symbol: string,
  seedPayout: number,
  bridgePrice: number | null,
): { price: number | null; payout: number; live: boolean } {
  const seed =
    bridgePrice != null && isPlausibleAssetPrice(bridgePrice, symbol) ? bridgePrice : null;
  const [price, setPrice] = useState<number | null>(seed);
  const [payout, setPayout] = useState(seedPayout);
  const [live, setLive] = useState(false);
  const sinceRef = useRef(0);
  const shownRef = useRef<number | null>(seed);
  const bridgeRef = useRef(bridgePrice);
  bridgeRef.current = bridgePrice;

  useEffect(() => {
    sinceRef.current = 0;
    const next = bridgeRef.current != null && isPlausibleAssetPrice(bridgeRef.current, symbol) ? bridgeRef.current : null;
    shownRef.current = next;
    setPrice(next);
    setLive(false);
  }, [symbol]);

  useEffect(() => {
    setPayout(seedPayout);
  }, [seedPayout]);

  const selectedSymbol = useAppStore((s) => s.selectedAsset?.symbol);
  const isFocused = selectedSymbol === symbol;

  useEffect(() => {
    if (!isFocused) return;
    void api.requestFocus(symbol, 120_000).catch(() => {});
  }, [isFocused, symbol]);

  useEffect(() => {
    let cancelled = false;

    const commit = (next: number, liveFlag: boolean) => {
      const value = glidePrice(symbol, shownRef.current, next);
      if (value == null) return;
      shownRef.current = value;
      setLive(liveFlag);
      setPrice(value);
    };

    const applyBridge = () => {
      const current = bridgeRef.current;
      if (current != null && isPlausibleAssetPrice(current, symbol)) {
        commit(current, false);
      }
    };

    const poll = async () => {
      if (useAppStore.getState().signalPhase === 'loading') return;
      try {
        const data = await api.getTicks(symbol, sinceRef.current, {
          timeoutMs: isFocused ? 600 : 800,
        });
        if (cancelled) return;
        if (data.payout != null) setPayout(data.payout);
        if (data.display != null && isPlausibleAssetPrice(data.display, symbol)) {
          commit(data.display, Boolean(data.live));
          return;
        }
        if (data.live && data.latest != null && isPlausibleAssetPrice(data.latest, symbol)) {
          commit(data.latest, true);
          if (data.ticks.length > 0) {
            sinceRef.current = data.ticks[data.ticks.length - 1]!.ts;
          }
          return;
        }
        if (data.catalog != null && isPlausibleAssetPrice(data.catalog, symbol)) {
          commit(data.catalog, false);
          return;
        }
        if (data.latest != null && isPlausibleAssetPrice(data.latest, symbol)) {
          commit(data.latest, false);
          return;
        }
        if (data.ticks.length > 0) {
          const last = data.ticks[data.ticks.length - 1]!;
          if (isPlausibleAssetPrice(last.price, symbol)) {
            sinceRef.current = last.ts;
            commit(last.price, Boolean(data.live));
            return;
          }
        }
        applyBridge();
        const storePrice = useAppStore
          .getState()
          .assets.find((a) => a.symbol === symbol)?.price;
        if (storePrice != null && isPlausibleAssetPrice(storePrice, symbol)) {
          commit(storePrice, false);
        }
      } catch {
        applyBridge();
      }
    };

    void poll();
    const id = setInterval(poll, isFocused ? 450 : 800);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [symbol, isFocused]);

  return { price, payout, live };
}
