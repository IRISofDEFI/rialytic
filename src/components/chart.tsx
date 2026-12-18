"use client";
import {
  CandlestickSeries,
  createChart,
  CrosshairMode,
  HistogramSeries,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { plainPrice, usd } from "@/lib/format";
import type { Candle } from "@/lib/market";
import { useTheme } from "./theme";

type Parts = { chart: IChartApi; candles: ISeriesApi<"Candlestick">; volume: ISeriesApi<"Histogram"> };

export function Chart({ data, frame, label }: { data: Candle[]; frame: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const parts = useRef<Parts | null>(null);
  const fitted = useRef("");
  const [hover, setHover] = useState<number | null>(null);
  const theme = useTheme(); // the chart draws with fixed colours, so it is rebuilt when the theme changes

  useEffect(() => {
    if (!box.current) return;
    const css = getComputedStyle(document.documentElement);
    const c = (name: string) => css.getPropertyValue(`--color-${name}`).trim();
    const guide = { color: c("slate"), labelBackgroundColor: c("brand") };
    const chart = createChart(box.current, {
      autoSize: true,
      layout: {
        background: { color: c("bg") },
        textColor: c("mute"),
        fontFamily: getComputedStyle(document.body).fontFamily,
        fontSize: 12,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: c("raised") } },
      crosshair: { mode: CrosshairMode.Normal, vertLine: guide, horzLine: guide },
      rightPriceScale: { borderColor: c("line"), scaleMargins: { top: 0.1, bottom: 0.24 } },
      timeScale: { borderColor: c("line"), timeVisible: true, secondsVisible: false, rightOffset: 4 },
      handleScroll: { vertTouchDrag: false },
    });
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: c("up"),
      wickUpColor: c("up"),
      downColor: c("down-fill"),
      wickDownColor: c("down-fill"),
      borderVisible: false,
      priceLineColor: c("sky"),
    });
    const volume = chart.addSeries(HistogramSeries, {
      color: `${c("slate")}80`,
      priceScaleId: "volume",
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat: { type: "volume" },
    });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
    chart.subscribeCrosshairMove((e) => setHover(typeof e.time === "number" ? e.time : null));
    parts.current = { chart, candles, volume };
    return () => {
      parts.current = null;
      fitted.current = "";
      chart.remove();
    };
  }, [theme]);

  useEffect(() => {
    const p = parts.current;
    const last = data.at(-1);
    if (!p || !last) return;
    const minMove = 10 ** Math.max(-14, Math.min(-2, Math.floor(Math.log10(last.close || 1)) - 4));
    p.candles.applyOptions({ priceFormat: { type: "custom", formatter: plainPrice, minMove } });
    p.candles.setData(data.map((d) => ({ ...d, time: d.time as UTCTimestamp })));
    p.volume.setData(data.map((d) => ({ time: d.time as UTCTimestamp, value: d.volume })));
    if (fitted.current !== frame) {
      // Show recent candles at a readable width. A refresh must not move the reader's view.
      const fit = Math.floor((box.current?.clientWidth ?? 800) / 9);
      p.chart.timeScale().setVisibleLogicalRange({ from: data.length - fit, to: data.length + 4 });
      fitted.current = frame;
    }
  }, [data, frame, theme]);

  const shown = (hover !== null && data.find((d) => d.time === hover)) || data.at(-1);
  return (
    <div className="flex h-full flex-col">
      {shown && (
        <p className="flex flex-wrap gap-x-3 px-4 py-2 text-[13px] md:px-6">
          {(["open", "high", "low", "close"] as const).map((k) => (
            <span key={k}>
              <span className="text-mute">{k.charAt(0).toUpperCase() + k.slice(1)}</span>{" "}
              <span className={shown.close >= shown.open ? "text-up" : "text-down"}>{plainPrice(shown[k])}</span>
            </span>
          ))}
          <span><span className="text-mute">Volume</span> {usd(shown.volume)}</span>
        </p>
      )}
      <div ref={box} role="img" aria-label={label} className="min-h-0 flex-1" />
    </div>
  );
}
