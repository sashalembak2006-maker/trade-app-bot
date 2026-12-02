import { useEffect, useRef } from 'react';
import { ColorType, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts';
import type { CandleBar } from '../../services/market-candles';

function digits(price: number): number {
  if (price >= 1000) return 2;
  if (price >= 50) return 3;
  if (price >= 5) return 4;
  return 5;
}

export function CandleChart({
  bars,
  resetKey,
  className = 'h-80',
  marker,
  sell = false,
}: {
  bars: CandleBar[];
  resetKey: string;
  className?: string;
  marker?: 'BUY' | 'SELL' | null;
  sell?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const fitted = useRef(false);
  const signature = useRef('');

  useEffect(() => {
    fitted.current = false;
    signature.current = '';
  }, [resetKey]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const chart = createChart(node, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#070d0b' },
        textColor: '#84958F',
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: 'rgba(0, 229, 138, 0.08)' },
        horzLines: { color: 'rgba(0, 229, 138, 0.08)' },
      },
      rightPriceScale: {
        borderColor: 'rgba(255,255,255,0.12)',
        scaleMargins: { top: 0.22, bottom: 0.22 },
      },
      timeScale: {
        borderColor: 'rgba(255,255,255,0.12)',
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: { vertLine: { color: 'rgba(0,229,138,0.35)' }, horzLine: { color: 'rgba(0,229,138,0.35)' } },
      handleScroll: true,
      handleScale: true,
      localization: {
        timeFormatter: (time: number) => new Date(time * 1000).toLocaleTimeString('uk-UA', {
          timeZone: 'Europe/Prague',
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    });
    const series = chart.addCandlestickSeries({
      upColor: '#00E58A',
      downColor: '#fb7185',
      borderUpColor: '#00E58A',
      borderDownColor: '#fb7185',
      wickUpColor: '#00E58A',
      wickDownColor: '#fb7185',
      priceLineColor: '#00E58A',
      lastValueVisible: true,
      priceLineVisible: true,
    });
    chartRef.current = chart;
    seriesRef.current = series;
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const series = seriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart) return;
    const price = bars[bars.length - 1]?.close ?? 1;
    series.applyOptions({
      priceFormat: { type: 'price', precision: digits(price), minMove: 10 ** -digits(price) },
      priceLineColor: sell ? '#fb7185' : '#00E58A',
    });
    const data = bars.map((bar) => ({
      time: bar.time as UTCTimestamp,
      open: bar.open,
      high: bar.high,
      low: bar.low,
      close: bar.close,
    }));
    if (data.length === 0) {
      series.setData([]);
      fitted.current = false;
      signature.current = '';
      return;
    }
    const prior = data[data.length - 2];
    const nextSignature = `${data[0]?.time}:${data.length}:${prior?.close ?? ''}:${marker ?? ''}`;
    if (!fitted.current || nextSignature !== signature.current) {
      series.setData(data);
      chart.timeScale().fitContent();
      fitted.current = true;
      signature.current = nextSignature;
    } else {
      const last = data[data.length - 1];
      if (last) series.update(last);
    }
    const lastBar = data[data.length - 1];
    if (lastBar && marker) {
      series.setMarkers([{
        time: lastBar.time,
        position: marker === 'BUY' ? 'belowBar' : 'aboveBar',
        color: marker === 'BUY' ? '#00E58A' : '#fb7185',
        shape: marker === 'BUY' ? 'arrowUp' : 'arrowDown',
        text: marker === 'BUY' ? 'BUY' : 'SELL',
      }]);
    } else {
      series.setMarkers([]);
    }
  }, [bars, marker, sell]);

  return <div ref={host} className={`${className} w-full`} />;
}
