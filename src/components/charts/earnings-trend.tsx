"use client";

import { EChart } from "../chart";
import { money } from "@/lib/format";

export function EarningsTrend({ items, type }: { items: { label: string; value: number }[]; type: string }) {
  return (
    <EChart
      ariaLabel={`${type} by period`}
      height={170}
      deps={[items, type]}
      build={(p) => ({
        grid: { left: 8, right: 8, top: 26, bottom: 24, containLabel: false },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } }, valueFormatter: (v: number) => money(v) },
        xAxis: {
          type: "category",
          data: items.map((i) => i.label),
          axisLine: { lineStyle: { color: p.axis } },
          axisTick: { show: false },
          axisLabel: { color: p.muted, fontSize: 11 },
        },
        yAxis: { type: "value", show: false, min: 0 },
        series: [
          {
            type: "bar",
            name: type,
            data: items.map((i) => i.value),
            barMaxWidth: 44,
            itemStyle: { color: p.s1, borderRadius: [4, 4, 0, 0] },
            label: { show: true, position: "top", color: p.ink2, fontSize: 12, formatter: (x: { value: number }) => money(x.value) },
          },
        ],
      })}
    />
  );
}
