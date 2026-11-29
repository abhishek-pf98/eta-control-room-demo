"use client";

import { useEffect, useState } from "react";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { EChart, echartsCore } from "../chart";
import { shortDate } from "@/lib/format";

const ABBR: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT",
  Delaware: "DE", "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL",
  Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD",
  Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT",
  Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY",
  "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA",
  "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT",
  Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY",
  "Puerto Rico": "PR",
};
const NAME_BY_ABBR = Object.fromEntries(Object.entries(ABBR).map(([n, a]) => [a, n]));

let mapReady: Promise<void> | null = null;
function ensureUsMap() {
  if (!mapReady) {
    mapReady = import("us-atlas/states-albers-10m.json").then((mod) => {
      const topo = (mod.default ?? mod) as unknown as Topology<{ states: GeometryCollection<{ name: string }> }>;
      const geo = feature(topo, topo.objects.states);
      echartsCore.registerMap("usa-albers", geo as never);
    });
  }
  return mapReady;
}

export function StateMap({ counts, active }: { counts: Record<string, number>; active: Record<string, number> }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    ensureUsMap().then(() => setReady(true));
  }, []);
  const max = Math.max(1, ...Object.values(counts));
  if (!ready) return <div className="h-[360px] animate-pulse rounded-xl bg-surface-2" />;
  return (
    <EChart
      ariaLabel="Map of the United States shaded by number of deals per state"
      height={360}
      deps={[counts, active]}
      build={(p, theme) => ({
        tooltip: {
          trigger: "item",
          formatter: (x: { name: string }) => {
            const a = ABBR[x.name];
            const c = counts[a] ?? 0;
            return `<b>${x.name}</b><br/>${c} deal${c === 1 ? "" : "s"}${active[a] ? ` · ${active[a]} active` : ""}`;
          },
        },
        visualMap: {
          min: 0,
          max,
          left: 0,
          bottom: 0,
          orient: "horizontal",
          itemWidth: 10,
          itemHeight: 120,
          text: [`${max}`, "0"],
          textStyle: { color: p.muted, fontSize: 11 },
          inRange: { color: [theme === "dark" ? "#232322" : "#efeee9", p.seq[2], p.seq[5], p.seq[7]] },
          calculable: false,
        },
        series: [
          {
            type: "map",
            map: "usa-albers",
            projection: { project: (pt: number[]) => pt, unproject: (pt: number[]) => pt },
            roam: false,
            layoutCenter: ["50%", "48%"],
            layoutSize: "100%",
            itemStyle: { borderColor: p.surface, borderWidth: 1, areaColor: theme === "dark" ? "#232322" : "#efeee9" },
            emphasis: { label: { show: false }, itemStyle: { areaColor: p.s2 } },
            select: { disabled: true },
            label: { show: false },
            data: Object.entries(counts).map(([abbr, value]) => ({ name: NAME_BY_ABBR[abbr] ?? abbr, value })),
          },
        ],
      })}
    />
  );
}

export function IndustryBars({ rows }: { rows: { industry: string; open: number; closed: number }[] }) {
  const ordered = [...rows].reverse();
  return (
    <EChart
      ariaLabel="Deals by industry, split into active and passed"
      height={Math.max(260, rows.length * 26 + 50)}
      deps={[rows]}
      build={(p) => ({
        grid: { left: 170, right: 36, top: 30, bottom: 10 },
        legend: { top: 0, right: 0, icon: "roundRect", itemWidth: 10, itemHeight: 10, textStyle: { color: p.ink2 }, data: ["Active / bidding", "Passed / dead"] },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } } },
        xAxis: { type: "value", splitLine: { lineStyle: { color: p.grid } }, axisLabel: { color: p.muted, fontSize: 11 } },
        yAxis: {
          type: "category",
          data: ordered.map((r) => r.industry),
          axisTick: { show: false },
          axisLine: { lineStyle: { color: p.axis } },
          axisLabel: { color: p.ink2, fontSize: 12, width: 160, overflow: "truncate" },
        },
        series: [
          {
            name: "Active / bidding",
            type: "bar",
            stack: "t",
            data: ordered.map((r) => r.open),
            itemStyle: { color: p.s1, borderColor: p.surface, borderWidth: 1 },
            barMaxWidth: 14,
          },
          {
            name: "Passed / dead",
            type: "bar",
            stack: "t",
            data: ordered.map((r) => r.closed),
            itemStyle: { color: p.context, borderRadius: [0, 4, 4, 0], borderColor: p.surface, borderWidth: 1 },
            barMaxWidth: 14,
            label: {
              show: true,
              position: "right",
              color: p.ink2,
              fontSize: 11,
              formatter: (x: { dataIndex: number }) => String(ordered[x.dataIndex].open + ordered[x.dataIndex].closed),
            },
          },
        ],
      })}
    />
  );
}

export function MultipleHistogram({ buckets, median }: { buckets: { label: string; count: number }[]; median: number | null }) {
  return (
    <EChart
      ariaLabel="Distribution of asking multiples"
      height={260}
      deps={[buckets, median]}
      build={(p) => ({
        grid: { left: 30, right: 8, top: 20, bottom: 28 },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } } },
        xAxis: {
          type: "category",
          data: buckets.map((b) => b.label),
          axisTick: { show: false },
          axisLine: { lineStyle: { color: p.axis } },
          axisLabel: { color: p.muted, fontSize: 11 },
        },
        yAxis: { type: "value", splitLine: { lineStyle: { color: p.grid } }, axisLabel: { color: p.muted, fontSize: 11 } },
        series: [
          {
            type: "bar",
            name: "Deals",
            data: buckets.map((b) => b.count),
            barCategoryGap: "18%",
            itemStyle: { color: p.s1, borderRadius: [4, 4, 0, 0] },
          },
        ],
      })}
    />
  );
}

export function WeeklyDeals({ weeks, counts }: { weeks: string[]; counts: number[] }) {
  return (
    <EChart
      ariaLabel="CIMs received per week"
      height={220}
      deps={[weeks, counts]}
      build={(p) => ({
        grid: { left: 30, right: 8, top: 16, bottom: 26 },
        tooltip: { trigger: "axis", axisPointer: { type: "line", lineStyle: { color: p.axis } } },
        xAxis: {
          type: "category",
          data: weeks.map((w) => shortDate(w)),
          axisTick: { show: false },
          axisLine: { lineStyle: { color: p.axis } },
          axisLabel: { color: p.muted, fontSize: 11 },
          boundaryGap: false,
        },
        yAxis: { type: "value", splitLine: { lineStyle: { color: p.grid } }, axisLabel: { color: p.muted, fontSize: 11 } },
        series: [
          {
            type: "line",
            name: "CIMs",
            data: counts,
            smooth: 0.3,
            symbol: "circle",
            symbolSize: 8,
            showSymbol: false,
            lineStyle: { color: p.s1, width: 2 },
            itemStyle: { color: p.s1, borderColor: p.surface, borderWidth: 2 },
            areaStyle: {
              color: {
                type: "linear", x: 0, y: 0, x2: 0, y2: 1,
                colorStops: [{ offset: 0, color: p.s1 + "55" }, { offset: 1, color: p.s1 + "00" }],
              },
            },
          },
        ],
      })}
    />
  );
}
