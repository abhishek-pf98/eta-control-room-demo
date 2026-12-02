import { Suspense } from "react";
import type { Metadata } from "next";
import { ExternalLink, FileSignature, Hourglass } from "lucide-react";
import { requireViewer } from "@/lib/session";
import { getSnapshot } from "@/lib/data";
import { STATUS_GROUP, type Inquiry } from "@/lib/models";
import { CIM_OVERDUE_DAYS, byOutreachPath, reachedLevel, timeToCim, waitingOn, type WaitingItem } from "@/lib/analytics";
import { daysBetween, shortDate, todayISO } from "@/lib/format";
import { Card, Empty, PageHeader, Skeleton, Stat } from "@/components/ui";
import { DaysHistogram, OutreachSankey, PathConversion, type SankeyLink, type SankeyNode } from "@/components/charts/outreach-charts";
import { InquiryTable } from "@/components/inquiry-table";

export const metadata: Metadata = { title: "Outreach" };

export default function OutreachPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Outreach />
    </Suspense>
  );
}

async function Outreach() {
  const viewer = await requireViewer();
  const snap = await getSnapshot(viewer);
  const { inquiries, deals } = snap;
  const today = todayISO();
  const dealById = new Map(deals.map((d) => [d.id, d]));

  const total = inquiries.length;
  const inFlight = inquiries.filter((i) => i.stage === "Inquiry sent").length;
  const noResp = inquiries.filter((i) => i.stage === "No response").length;
  const responded = inquiries.filter((i) => reachedLevel(i) >= 1).length;
  const signed = inquiries.filter((i) => reachedLevel(i) >= 2).length;
  const cims = inquiries.filter((i) => reachedLevel(i) >= 3);
  const decided = total - inFlight; // excludes inquiries still inside the 14-day window
  const ttc = timeToCim(inquiries).sort((a, b) => a - b);
  const median = ttc.length ? ttc[Math.floor(ttc.length / 2)] : null;

  // CIM → pipeline outcome via the "Pipeline deal" relation.
  const outcome = { active: 0, bidding: 0, closed: 0, unlinked: 0 };
  for (const i of cims) {
    const d = i.pipelineDealIds.map((id) => dealById.get(id)).find(Boolean);
    if (!d) outcome.unlinked++;
    else outcome[STATUS_GROUP[d.status]]++;
  }

  const nodes: SankeyNode[] = [
    { name: "Inquiries", kind: "main", depth: 0 },
    { name: "Replied", kind: "main", depth: 1 },
    { name: "No response", kind: "drop", depth: 1 },
    { name: "Awaiting reply", kind: "wait", depth: 1 },
    { name: "NDA signed", kind: "main", depth: 2 },
    { name: "NDA to sign", kind: "wait", depth: 2 },
    { name: "Passed early", kind: "drop", depth: 2 },
    { name: "CIM received", kind: "main", depth: 3 },
    { name: "Waiting on CIM", kind: "wait", depth: 3 },
    { name: "Active", kind: "main", depth: 4 },
    { name: "Bidding / LOI", kind: "bid", depth: 4 },
    { name: "Passed / dead", kind: "closed", depth: 4 },
    { name: "Not linked", kind: "wait", depth: 4 },
  ];
  const ndaToSign = inquiries.filter((i) => i.stage === "NDA received").length;
  const waitingCim = inquiries.filter((i) => i.stage === "NDA signed").length;
  const otherReplied = responded - signed - ndaToSign; // e.g. "Passed" after reply
  const raw: SankeyLink[] = [
    { source: "Inquiries", target: "Replied", value: responded },
    { source: "Inquiries", target: "No response", value: noResp },
    { source: "Inquiries", target: "Awaiting reply", value: inFlight },
    { source: "Replied", target: "NDA signed", value: signed },
    { source: "Replied", target: "NDA to sign", value: ndaToSign },
    { source: "Replied", target: "Passed early", value: Math.max(0, otherReplied) },
    { source: "NDA signed", target: "CIM received", value: cims.length },
    { source: "NDA signed", target: "Waiting on CIM", value: waitingCim },
    { source: "CIM received", target: "Active", value: outcome.active },
    { source: "CIM received", target: "Bidding / LOI", value: outcome.bidding },
    { source: "CIM received", target: "Passed / dead", value: outcome.closed },
    { source: "CIM received", target: "Not linked", value: outcome.unlinked },
  ];
  const links = raw.filter((l) => l.value > 0);
  const usedNodes = new Set(links.flatMap((l) => [l.source, l.target]));

  const buckets = [
    { label: "0", test: (d: number) => d === 0 },
    { label: "1", test: (d: number) => d === 1 },
    { label: "2", test: (d: number) => d === 2 },
    { label: "3", test: (d: number) => d === 3 },
    { label: "4–7", test: (d: number) => d >= 4 && d <= 7 },
    { label: "8–14", test: (d: number) => d >= 8 && d <= 14 },
    { label: "15+", test: (d: number) => d >= 15 },
  ].map((b) => ({ label: b.label, count: ttc.filter(b.test).length }));

  const wait = waitingOn(inquiries, today);
  const firstInq = inquiries.map((i) => i.dateInquired).filter(Boolean).sort()[0];

  return (
    <>
      <PageHeader
        title="Outreach"
        subtitle={`Every BizBuySell listing you inquired on${firstInq ? ` since ${shortDate(firstInq)}` : ""}, whether or not a CIM came back`}
        snapshot={snap}
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-4">
        <Stat source="outreach" label="Inquiries" value={total} sub={<span className="text-muted">{inFlight} still inside 14 days</span>} />
        <Stat
          source="outreach"
          label="Reply rate"
          value={decided ? `${Math.round((responded / Math.max(1, decided)) * 100)}%` : "—"}
          sub={<span className="text-muted">of inquiries older than 14 days</span>}
        />
        <Stat source="outreach" label="NDA → CIM" value={signed ? `${Math.round((cims.length / signed) * 100)}%` : "—"} sub={<span className="text-muted">{cims.length} CIMs from {signed} NDAs</span>} />
        <Stat source="outreach" label="Median days to CIM" value={median ?? "—"} sub={<span className="text-muted">from inquiry, {ttc.length} CIMs</span>} />
        <Stat
          className="col-span-2 lg:col-span-1"
          source="outreach"
          label="Waiting on"
          value={wait.signNda.length + wait.cimOverdueCount}
          accent
          sub={<span className="text-muted">{wait.signNda.length} NDAs to sign · {wait.cimOverdueCount} CIMs overdue</span>}
        />
      </div>

      <Card source="both" eyebrow="Funnel" title="Where every inquiry ended up" className="mb-4">
        <OutreachSankey nodes={nodes.filter((n) => usedNodes.has(n.name))} links={links} />
        <p className="text-xs text-muted mt-2">
          Gray boxes are still in motion or dropped off. CIM outcomes come from each inquiry&apos;s linked pipeline deal.
        </p>
      </Card>

      <section id="waiting" className="scroll-mt-6 grid lg:grid-cols-2 gap-4 mb-4">
        <WaitingList
          title="NDAs to sign"
          icon={<FileSignature size={16} className="text-s1" />}
          items={wait.signNda}
          empty="No NDAs waiting on you."
          note="Days since the inquiry"
          today={today}
        />
        <WaitingList
          title="Signed, CIM not received"
          icon={<Hourglass size={16} className="text-s2" />}
          items={wait.cimOverdue}
          empty="Every signed NDA has a CIM."
          note={`Days since NDA signed · ${CIM_OVERDUE_DAYS}+ is overdue`}
          threshold={CIM_OVERDUE_DAYS}
          today={today}
        />
      </section>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card source="outreach" eyebrow="By outreach path" title="Which approach gets replies">
          <PathConversion rows={byOutreachPath(inquiries)} />
        </Card>
        <Card source="outreach" eyebrow="Speed" title="Days from inquiry to CIM" action={median != null ? <span className="text-xs text-muted">median {median}d</span> : null}>
          {ttc.length ? <DaysHistogram buckets={buckets} /> : <Empty>No CIMs with both dates yet.</Empty>}
        </Card>
      </div>

      <Card source="outreach" eyebrow="All inquiries" title="Every listing you've reached out on">
        <InquiryTable inquiries={inquiries} />
      </Card>
    </>
  );
}

function WaitingList({
  title,
  icon,
  items,
  empty,
  note,
  threshold,
  today,
}: {
  title: string;
  icon: React.ReactNode;
  items: WaitingItem[];
  empty: string;
  note: string;
  threshold?: number;
  today: string;
}) {
  const max = Math.max(14, ...items.map((i) => i.days));
  return (
    <Card
      source="outreach"
      title={
        <span className="inline-flex items-center gap-2">
          {icon} {title} <span className="text-muted font-normal tabular">{items.length}</span>
        </span>
      }
      action={<span className="text-xs text-muted">{note}</span>}
    >
      {items.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <ul className="space-y-1 max-h-[420px] overflow-y-auto scroll-x -mr-2 pr-2">
          {items.map(({ inquiry: i, days }) => (
            <WaitingRow key={i.id} i={i} days={days} max={max} overdue={threshold != null && days >= threshold} today={today} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function WaitingRow({ i, days, max, overdue, today }: { i: Inquiry; days: number; max: number; overdue: boolean; today: string }) {
  const since = i.dateNdaSigned ?? i.dateInquired;
  return (
    <li className="rounded-xl px-3 py-2 -mx-3 hover:bg-surface-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium truncate">{i.name}</div>
          <div className="text-xs text-muted truncate">
            {[i.brokerFirm ?? i.broker, i.location].filter(Boolean).join(" · ")}
            {since && ` · since ${shortDate(since)}`}
          </div>
        </div>
        {i.listingUrl && (
          <a href={i.listingUrl} target="_blank" rel="noreferrer" className="text-muted hover:text-ink" aria-label="Open listing">
            <ExternalLink size={15} />
          </a>
        )}
        <div className={`w-12 text-right text-sm font-semibold tabular ${overdue ? "text-serious" : ""}`}>
          {since ? daysBetween(since, today) : days}d
        </div>
      </div>
      <div className="mt-1.5 h-1 rounded-full bg-surface-3 overflow-hidden">
        <div className={`h-full rounded-full ${overdue ? "bg-serious" : "bg-s1"}`} style={{ width: `${Math.min(100, (days / max) * 100)}%` }} />
      </div>
    </li>
  );
}
