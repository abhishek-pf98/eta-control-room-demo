"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as echarts from "echarts/core";
import { BarChart, HeatmapChart, LineChart, MapChart, SankeyChart, ScatterChart, CustomChart } from "echarts/charts";
import {
  CalendarComponent,
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  MarkAreaComponent,
  TooltipComponent,
  VisualMapComponent,
  GeoComponent,
  DatasetComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { EChartsCoreOption } from "echarts/core";

echarts.use([
  BarChart, HeatmapChart, LineChart, MapChart, SankeyChart, ScatterChart, CustomChart,
  CalendarComponent, GridComponent, LegendComponent, MarkLineComponent, MarkAreaComponent,
  TooltipComponent, VisualMapComponent, GeoComponent, DatasetComponent, CanvasRenderer,
]);

export type Theme = "dark" | "light";

/** Palette mirrors globals.css tokens (validated with the dataviz checker). */
export const PALETTE = {
  dark: {
    surface: "#1a1a19", ink: "#f0efec", ink2: "#c3c2b7", muted: "#898781", grid: "#2c2c2a", axis: "#383835",
    s1: "#3987e5", s2: "#d95926", s3: "#199e70", context: "#6b6a66", tooltip: "#232322",
    seq: ["#1d2a3a", "#184f95", "#1c5cab", "#256abf", "#2a78d6", "#3987e5", "#6da7ec", "#9ec5f4"],
    ordinal: ["#9ec5f4", "#6da7ec", "#3987e5", "#256abf", "#184f95"],
  },
  light: {
    surface: "#fcfcfb", ink: "#0b0b0b", ink2: "#52514e", muted: "#898781", grid: "#e1e0d9", axis: "#c3c2b7",
    s1: "#2a78d6", s2: "#eb6834", s3: "#1baf7a", context: "#c9c8c1", tooltip: "#ffffff",
    seq: ["#eef3f9", "#cde2fb", "#9ec5f4", "#6da7ec", "#3987e5", "#2a78d6", "#1c5cab", "#104281"],
    ordinal: ["#86b6ef", "#5598e7", "#2a78d6", "#1c5cab", "#104281"],
  },
} as const;
export type Pal = (typeof PALETTE)[Theme];

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
export function useTheme(): Theme {
  return useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
    () => "dark",
  );
}

function baseOption(p: Pal): EChartsCoreOption {
  return {
    backgroundColor: "transparent",
    textStyle: { fontFamily: "var(--font-geist-sans), system-ui, sans-serif", color: p.ink2 },
    animationDuration: 600,
    animationEasing: "cubicOut",
    tooltip: {
      backgroundColor: p.tooltip,
      borderColor: p.grid,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: { color: p.ink, fontSize: 12 },
      extraCssText: "border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.25);",
    },
  };
}

/**
 * Canvas chart that follows the app theme. `build` receives the palette so
 * options stay theme-correct; it re-runs when the theme or deps change.
 */
export function EChart({
  build,
  deps,
  height = 280,
  className,
  onClick,
  ariaLabel,
}: {
  build: (p: Pal, theme: Theme) => EChartsCoreOption;
  deps: unknown[];
  height?: number | string;
  className?: string;
  onClick?: (params: { data?: unknown; name?: string; seriesName?: string; dataIndex?: number }) => void;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const theme = useTheme();
  const [ready, setReady] = useState(false);
  const clickRef = useRef(onClick);
  useEffect(() => {
    clickRef.current = onClick;
  }, [onClick]);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: "canvas" });
    chartRef.current = chart;
    chart.on("click", (params) => clickRef.current?.(params as never));
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    setReady(true);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !chartRef.current) return;
    const p = PALETTE[theme];
    chartRef.current.setOption({ ...baseOption(p), ...build(p, theme) }, { notMerge: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, theme, ...deps]);

  return <div ref={ref} role="img" aria-label={ariaLabel} className={className} style={{ height, width: "100%" }} />;
}

export const echartsCore = echarts;
