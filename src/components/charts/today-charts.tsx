"use client";

import { EChart } from "../chart";
import { shortDate } from "@/lib/format";

export function DealFlowCalendar({
  data,
  start,
  end,
  label,
}: {
  data: [string, number][];
  start: string;
  end: string;
  label: string;
}) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <EChart
      ariaLabel={label}
      height={190}
      deps={[data, start, end]}
      build={(p, theme) => ({
        tooltip: {
          formatter: (x: { value: [string, number] }) =>
            `${shortDate(x.value[0])}<br/><b>${x.value[1]}</b> ${x.value[1] === 1 ? "CIM" : "CIMs"} received`,
        },
        visualMap: {
          min: 0,
          max,
          show: false,
          inRange: { color: theme === "dark" ? [p.seq[1], p.seq[7]] : [p.seq[1], p.seq[7]] },
        },
        calendar: {
          range: [start, end],
          top: 26,
          left: 34,
          right: 8,
          bottom: 4,
          cellSize: ["auto", 16],
          splitLine: { show: false },
          itemStyle: { color: theme === "dark" ? "#232322" : "#efeee9", borderColor: p.surface, borderWidth: 3 },
          yearLabel: { show: false },
          dayLabel: { firstDay: 1, nameMap: ["S", "M", "T", "W", "T", "F", "S"], color: p.muted, fontSize: 10 },
          monthLabel: { color: p.muted, fontSize: 11 },
        },
        series: [
          {
            type: "heatmap",
            coordinateSystem: "calendar",
            data: data.filter((d) => d[1] > 0),
            itemStyle: { borderRadius: 3, borderColor: p.surface, borderWidth: 2 },
          },
        ],
      })}
    />
  );
}

export function WeeklyFlowBars({
  weeks,
  inquiries,
  cims,
}: {
  weeks: string[];
  inquiries: number[];
  cims: number[];
}) {
  return (
    <EChart
      ariaLabel="Inquiries sent and CIMs received per week"
      height={240}
      deps={[weeks, inquiries, cims]}
      build={(p) => ({
        grid: { left: 32, right: 8, top: 36, bottom: 24 },
        legend: {
          top: 0,
          right: 0,
          icon: "roundRect",
          itemWidth: 10,
          itemHeight: 10,
          textStyle: { color: p.ink2 },
          data: ["Inquiries sent", "CIMs received"],
        },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } } },
        xAxis: {
          type: "category",
          data: weeks.map((w) => shortDate(w)),
          axisLine: { lineStyle: { color: p.axis } },
          axisTick: { show: false },
          axisLabel: { color: p.muted, fontSize: 11 },
        },
        yAxis: {
          type: "value",
          splitLine: { lineStyle: { color: p.grid } },
          axisLabel: { color: p.muted, fontSize: 11 },
        },
        series: [
          {
            name: "Inquiries sent",
            type: "bar",
            data: inquiries,
            itemStyle: { color: p.s1, borderRadius: [4, 4, 0, 0] },
            barMaxWidth: 16,
            barGap: "20%",
          },
          {
            name: "CIMs received",
            type: "bar",
            data: cims,
            itemStyle: { color: p.s2, borderRadius: [4, 4, 0, 0] },
            barMaxWidth: 16,
          },
        ],
      })}
    />
  );
}
