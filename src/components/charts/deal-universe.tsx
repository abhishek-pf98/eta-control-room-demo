"use client";

import { useRouter } from "next/navigation";
import { EChart } from "../chart";
import { money, multipleStr } from "@/lib/format";
import type { StatusGroup } from "@/lib/models";

export type UniversePoint = {
  id: string;
  name: string;
  earnings: number;
  asking: number;
  group: StatusGroup;
  status: string;
  multiple: number;
};

const GUIDES = [2, 3, 4, 5];

/**
 * Asking price vs. headline earnings on log–log axes, with constant-multiple
 * guide lines. Active = blue, bidding = orange, passed/dead = recessive gray.
 * Deals missing either number are not plotted (caller shows the count).
 */
export function DealUniverse({
  points,
  highlight = [],
  height = 420,
  compact = false,
}: {
  points: UniversePoint[];
  highlight?: string[];
  height?: number;
  compact?: boolean;
}) {
  const router = useRouter();
  const hl = new Set(highlight);
  const xs = points.map((p) => p.earnings);
  const xMin = Math.max(50_000, Math.min(...xs, 100_000) * 0.8);
  const xMax = Math.max(...xs, 1_000_000) * 1.25;
  const ys = points.map((p) => p.asking);
  const yMin = Math.max(100_000, Math.min(...ys, 300_000) * 0.8);
  const yMax = Math.max(...ys, 3_000_000) * 1.25;

  const toData = (p: UniversePoint) => ({ value: [p.earnings, p.asking], id: p.id, p });
  const closed = points.filter((p) => p.group === "closed" && !hl.has(p.id));
  const active = points.filter((p) => p.group === "active" && !hl.has(p.id));
  const bidding = points.filter((p) => p.group === "bidding" && !hl.has(p.id));
  const highlighted = points.filter((p) => hl.has(p.id));

  return (
    <EChart
      ariaLabel="Scatter plot of asking price versus earnings for every deal"
      height={height}
      deps={[points, highlight.join(","), compact]}
      onClick={(params) => {
        const d = params.data as { id?: string } | undefined;
        if (d?.id) router.push(`/app/deals/${d.id}`);
      }}
      build={(p) => ({
        grid: { left: compact ? 48 : 60, right: compact ? 28 : 40, top: compact ? 16 : 40, bottom: compact ? 36 : 44 },
        legend: compact
          ? undefined
          : {
              top: 0,
              right: 0,
              icon: "circle",
              itemWidth: 9,
              itemHeight: 9,
              textStyle: { color: p.ink2 },
              data: ["Active", "Bidding / LOI", "Passed / dead"],
            },
        tooltip: {
          trigger: "item",
          formatter: (x: { data: { p?: UniversePoint } }) => {
            const d = x.data?.p;
            if (!d) return "";
            return `<b>${escapeHtml(d.name)}</b><br/>${d.status}<br/>Asking <b>${money(d.asking)}</b> · Earnings <b>${money(
              d.earnings,
            )}</b><br/>Multiple <b>${multipleStr(d.multiple)}</b>`;
          },
        },
        xAxis: {
          type: "log",
          min: xMin,
          max: xMax,
          name: compact ? "" : "Earnings (log)",
          nameLocation: "middle",
          nameGap: 28,
          nameTextStyle: { color: p.muted, fontSize: 11 },
          axisLine: { lineStyle: { color: p.axis } },
          splitLine: { lineStyle: { color: p.grid } },
          axisLabel: { color: p.muted, fontSize: 11, showMinLabel: false, showMaxLabel: false, formatter: (v: number) => money(v) },
        },
        yAxis: {
          type: "log",
          min: yMin,
          max: yMax,
          name: compact ? "" : "Asking (log)",
          nameTextStyle: { color: p.muted, fontSize: 11, align: "left" },
          axisLine: { show: false },
          splitLine: { lineStyle: { color: p.grid } },
          axisLabel: { color: p.muted, fontSize: 11, showMinLabel: false, showMaxLabel: false, formatter: (v: number) => money(v) },
        },
        series: [
          ...GUIDES.map((m) => {
            const x0 = Math.max(xMin, yMin / m);
            const x1 = Math.min(xMax, yMax / m);
            return {
              type: "line",
              silent: true,
              symbol: "none",
              data: x1 > x0 ? [[x0, x0 * m], [x1, x1 * m]] : [],
              lineStyle: { color: p.axis, width: 1, type: [4, 4] },
              endLabel: { show: true, formatter: `${m}×`, color: p.muted, fontSize: 11 },
              z: 1,
            };
          }),
          {
            name: "Passed / dead",
            type: "scatter",
            data: closed.map(toData),
            symbolSize: compact ? 6 : 8,
            itemStyle: { color: p.context, opacity: 0.55 },
            z: 2,
          },
          {
            name: "Active",
            type: "scatter",
            data: active.map(toData),
            symbolSize: compact ? 9 : 12,
            itemStyle: { color: p.s1, borderColor: p.surface, borderWidth: 2 },
            z: 4,
          },
          {
            name: "Bidding / LOI",
            type: "scatter",
            data: bidding.map(toData),
            symbolSize: compact ? 9 : 12,
            itemStyle: { color: p.s2, borderColor: p.surface, borderWidth: 2 },
            z: 4,
          },
          {
            name: "Selected",
            type: "scatter",
            data: highlighted.map(toData),
            symbolSize: 18,
            itemStyle: {
              color: (x: { data: { p: UniversePoint } }) =>
                x.data.p.group === "bidding" ? p.s2 : x.data.p.group === "active" ? p.s1 : p.ink2,
              borderColor: p.ink,
              borderWidth: 2.5,
              shadowBlur: 12,
              shadowColor: "rgba(0,0,0,0.35)",
            },
            label: {
              show: true,
              position: "right",
              formatter: (x: { data: { p: UniversePoint } }) => truncate(x.data.p.name, 26),
              color: p.ink,
              fontSize: 12,
              fontWeight: 600,
            },
            z: 6,
          },
        ],
      })}
    />
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
