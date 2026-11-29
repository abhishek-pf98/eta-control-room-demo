"use client";

import { EChart, type Pal } from "../chart";

export type SankeyNode = { name: string; kind: "main" | "drop" | "wait" | "bid" | "closed"; depth: number };
export type SankeyLink = { source: string; target: string; value: number };

function nodeColor(p: Pal, n: SankeyNode) {
  if (n.kind === "drop" || n.kind === "closed") return p.context;
  if (n.kind === "wait") return p.ink2;
  if (n.kind === "bid") return p.s2;
  return p.ordinal[Math.min(n.depth, p.ordinal.length - 1)];
}

export function OutreachSankey({ nodes, links }: { nodes: SankeyNode[]; links: SankeyLink[] }) {
  return (
    <EChart
      ariaLabel="Sankey diagram of inquiries flowing to NDA, CIM and pipeline outcomes"
      height={380}
      deps={[nodes, links]}
      build={(p) => ({
        tooltip: {
          trigger: "item",
          formatter: (x: { dataType: string; data: { source?: string; target?: string; value?: number; name?: string }; value: number }) =>
            x.dataType === "edge"
              ? `${x.data.source} → ${x.data.target}<br/><b>${x.data.value}</b>`
              : `${x.data.name}<br/><b>${x.value}</b>`,
        },
        series: [
          {
            type: "sankey",
            left: 8,
            right: 150,
            top: 12,
            bottom: 12,
            nodeWidth: 12,
            nodeGap: 14,
            layoutIterations: 0,
            draggable: false,
            emphasis: { focus: "adjacency" },
            data: nodes.map((n) => ({
              name: n.name,
              depth: n.depth,
              itemStyle: { color: nodeColor(p, n), borderWidth: 0, borderRadius: 3 },
            })),
            links,
            lineStyle: { color: "gradient", opacity: 0.28, curveness: 0.5 },
            label: {
              color: p.ink,
              fontSize: 12,
              formatter: (x: { name: string; value: number }) => `{n|${x.name}}  {v|${x.value}}`,
              rich: { n: { color: p.ink2, fontSize: 12 }, v: { color: p.ink, fontWeight: 700, fontSize: 12 } },
            },
          },
        ],
      })}
    />
  );
}

export function PathConversion({
  rows,
}: {
  rows: { path: string; sent: number; nda: number; cim: number }[];
}) {
  const ordered = [...rows].reverse();
  return (
    <EChart
      ariaLabel="Response and CIM rate by outreach path"
      height={Math.max(220, rows.length * 44 + 60)}
      deps={[rows]}
      build={(p) => ({
        grid: { left: 110, right: 48, top: 34, bottom: 16 },
        legend: {
          top: 0,
          right: 0,
          icon: "roundRect",
          itemWidth: 10,
          itemHeight: 10,
          textStyle: { color: p.ink2 },
          data: ["Got NDA or further", "Got CIM"],
        },
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } },
          formatter: (items: { dataIndex: number }[]) => {
            const r = ordered[items[0].dataIndex];
            return `<b>${r.path}</b><br/>${r.sent} inquiries<br/>${r.nda} got an NDA (${pct(r.nda, r.sent)})<br/>${r.cim} got a CIM (${pct(r.cim, r.sent)})`;
          },
        },
        xAxis: {
          type: "value",
          max: 100,
          splitLine: { lineStyle: { color: p.grid } },
          axisLabel: { color: p.muted, fontSize: 11, formatter: "{value}%" },
        },
        yAxis: {
          type: "category",
          data: ordered.map((r) => `${r.path}`),
          axisLine: { lineStyle: { color: p.axis } },
          axisTick: { show: false },
          axisLabel: { color: p.ink2, fontSize: 12 },
        },
        series: [
          {
            name: "Got NDA or further",
            type: "bar",
            data: ordered.map((r) => (r.sent ? Math.round((r.nda / r.sent) * 100) : 0)),
            itemStyle: { color: p.s1, borderRadius: [0, 4, 4, 0] },
            barMaxWidth: 12,
            barGap: "30%",
            label: { show: true, position: "right", color: p.ink2, fontSize: 11, formatter: "{c}%" },
          },
          {
            name: "Got CIM",
            type: "bar",
            data: ordered.map((r) => (r.sent ? Math.round((r.cim / r.sent) * 100) : 0)),
            itemStyle: { color: p.s2, borderRadius: [0, 4, 4, 0] },
            barMaxWidth: 12,
            label: { show: true, position: "right", color: p.ink2, fontSize: 11, formatter: "{c}%" },
          },
        ],
      })}
    />
  );
}

function pct(a: number, b: number) {
  return b ? `${Math.round((a / b) * 100)}%` : "—";
}

export function DaysHistogram({ buckets }: { buckets: { label: string; count: number }[] }) {
  return (
    <EChart
      ariaLabel="Distribution of days from inquiry to CIM"
      height={220}
      deps={[buckets]}
      build={(p) => ({
        grid: { left: 28, right: 8, top: 16, bottom: 28 },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow", shadowStyle: { color: "rgba(127,127,127,0.08)" } } },
        xAxis: {
          type: "category",
          data: buckets.map((b) => b.label),
          axisLine: { lineStyle: { color: p.axis } },
          axisTick: { show: false },
          axisLabel: { color: p.muted, fontSize: 11 },
          name: "days",
          nameLocation: "end",
          nameTextStyle: { color: p.muted, fontSize: 10 },
        },
        yAxis: { type: "value", splitLine: { lineStyle: { color: p.grid } }, axisLabel: { color: p.muted, fontSize: 11 } },
        series: [
          {
            type: "bar",
            name: "CIMs",
            data: buckets.map((b) => b.count),
            barMaxWidth: 28,
            itemStyle: { color: p.s1, borderRadius: [4, 4, 0, 0] },
          },
        ],
      })}
    />
  );
}
