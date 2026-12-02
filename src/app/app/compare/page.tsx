import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Crown } from "lucide-react";
import { requireViewer } from "@/lib/session";
import { getSnapshot } from "@/lib/data";
import { STATUS_GROUP, headlineEarnings, type Deal } from "@/lib/models";
import { money, multipleStr, pct, shortDate } from "@/lib/format";
import { universePoints } from "@/lib/universe";
import { Card, PageHeader, Skeleton, StatusPill, Undisclosed } from "@/components/ui";
import { ComparePicker, type PickItem } from "@/components/compare-picker";
import { DealUniverse } from "@/components/charts/deal-universe";

export const metadata: Metadata = { title: "Compare" };

export default function ComparePage({ searchParams }: PageProps<"/app/compare">) {
  return (
    <Suspense fallback={<Skeleton rows={1} />}>
      <Compare searchParams={searchParams} />
    </Suspense>
  );
}

type Num = { get: (d: Deal) => number | null; fmt: (v: number) => string; better?: "high" | "low"; dash?: boolean };

const growth = (d: Deal) =>
  d.earnings2024 && d.earnings2025 ? (d.earnings2025 - d.earnings2024) / Math.abs(d.earnings2024) : null;

async function Compare({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const snap = await getSnapshot(viewer);
  const raw = typeof sp.ids === "string" ? sp.ids.split(",") : [];
  const byId = new Map(snap.deals.map((d) => [d.id, d]));
  const ids = [...new Set(raw)].filter((id) => byId.has(id)).slice(0, 4);
  const chosen = ids.map((id) => byId.get(id)!);

  const items: PickItem[] = snap.deals.map((d) => ({
    id: d.id,
    name: d.name,
    sub: [d.status, d.location, d.asking != null ? money(d.asking) : null].filter(Boolean).join(" · "),
    group: STATUS_GROUP[d.status],
  }));
  const { points } = universePoints(snap.deals);

  const numRows: [string, Num][] = [
    ["Asking price", { get: (d) => d.asking, fmt: money }],
    ["Earnings (headline)", { get: (d) => headlineEarnings(d).value, fmt: money, better: "high" }],
    ["Revenue FY25", { get: (d) => d.revenue2025, fmt: money, better: "high" }],
    ["Multiple", { get: (d) => d.multiple, fmt: multipleStr, better: "low", dash: true }],
    ["Margin", { get: (d) => d.margin, fmt: (v) => pct(v, 1), better: "high", dash: true }],
    ["Earnings growth FY24→25", { get: growth, fmt: (v) => `${v >= 0 ? "+" : ""}${pct(v, 0)}`, better: "high", dash: true }],
  ];

  return (
    <>
      <PageHeader title="Compare" subtitle="Up to four deals side by side" snapshot={snap} />
      <ComparePicker items={items} selected={ids} />

      {chosen.length === 0 ? (
        <Card>
          <p className="text-sm text-muted text-center py-10">
            Add deals above, or use <span className="text-ink">Compare</span> on any deal page.
          </p>
        </Card>
      ) : (
        <>
          <div className="card overflow-x-auto scroll-x mb-4">
            <table className="w-full text-sm" style={{ minWidth: 200 + chosen.length * 200 }}>
              <thead>
                <tr className="border-b border-line">
                  <th className="w-[190px]" />
                  {chosen.map((d) => (
                    <th key={d.id} className="text-left font-normal p-4 align-top">
                      <Link href={`/app/deals/${d.id}`} className="font-semibold text-[15px] hover:underline leading-snug block">
                        {d.name}
                      </Link>
                      <div className="mt-2">
                        <StatusPill status={d.status} />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <TextRow label="Location" deals={chosen} get={(d) => d.location ?? "Undisclosed"} />
                <TextRow label="Industry" deals={chosen} get={(d) => d.industry ?? "—"} />
                {numRows.map(([label, n]) => (
                  <NumRow key={label} label={label} deals={chosen} n={n} />
                ))}
                <TextRow label="Earnings type" deals={chosen} get={(d) => `${d.earningsType ?? "—"}${headlineEarnings(d).period ? ` · ${headlineEarnings(d).period}` : ""}`} />
                <TextRow label="Real estate" deals={chosen} get={(d) => d.realEstate ?? "—"} />
                <TextRow label="CIM received" deals={chosen} get={(d) => shortDate(d.dateReceived)} />
                <TextRow label="Next deadline" deals={chosen} get={(d) => (d.nextDeadline ? `${shortDate(d.nextDeadline)}${d.deadlineNote ? ` · ${d.deadlineNote}` : ""}` : "—")} />
                <TextRow label="Broker" deals={chosen} get={(d) => [d.broker, d.brokerFirm].filter(Boolean).join(", ") || "—"} />
                <TextRow label="Red flags / notes" deals={chosen} get={(d) => d.notes ?? "—"} wrap />
              </tbody>
            </table>
          </div>
          <Card source="cims" eyebrow="Position" title="Where they sit among all CIMs received">
            <DealUniverse points={points} highlight={ids} height={340} compact />
          </Card>
        </>
      )}
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr className="border-b border-line last:border-0">
      <th className="text-left font-medium text-muted text-xs uppercase tracking-wide px-4 py-3 align-top">{label}</th>
      {children}
    </tr>
  );
}

function TextRow({ label, deals, get, wrap }: { label: string; deals: Deal[]; get: (d: Deal) => string; wrap?: boolean }) {
  return (
    <Row label={label}>
      {deals.map((d) => (
        <td key={d.id} className={`px-4 py-3 align-top text-ink-2 ${wrap ? "whitespace-pre-line leading-relaxed" : ""}`}>
          {get(d)}
        </td>
      ))}
    </Row>
  );
}

function NumRow({ label, deals, n }: { label: string; deals: Deal[]; n: Num }) {
  const vals = deals.map((d) => n.get(d));
  const present = vals.filter((v): v is number => v != null);
  const max = Math.max(...present.map(Math.abs), 0);
  const best =
    n.better && present.length > 1 ? (n.better === "high" ? Math.max(...present) : Math.min(...present.filter((v) => v > 0))) : null;
  return (
    <Row label={label}>
      {vals.map((v, i) => (
        <td key={deals[i].id} className="px-4 py-3 align-top">
          {v == null ? (
            n.dash ? <span className="text-muted">—</span> : <Undisclosed />
          ) : (
            <div>
              <div className={`tabular font-semibold inline-flex items-center gap-1.5 ${v === best ? "text-ink" : "text-ink-2"}`}>
                {n.fmt(v)}
                {v === best && <Crown size={13} className="text-accent" aria-label="best" />}
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-surface-3 overflow-hidden max-w-[160px]">
                <div className="h-full rounded-full bg-s1" style={{ width: `${max ? (Math.abs(v) / max) * 100 : 0}%`, opacity: v === best || !n.better ? 1 : 0.55 }} />
              </div>
            </div>
          )}
        </td>
      ))}
    </Row>
  );
}
