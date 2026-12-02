import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  ExternalLink,
  FolderOpen,
  GitCompareArrows,
  Mail,
  Phone,
  TriangleAlert,
} from "lucide-react";
import { requireViewer } from "@/lib/session";
import { getSnapshot } from "@/lib/data";
import { headlineEarnings, type Deal, type Inquiry } from "@/lib/models";
import { dealMetricPool, inquiryByDeal } from "@/lib/analytics";
import { daysBetween, money, multipleStr, pct, percentileRank, relDays, shortDate, todayISO } from "@/lib/format";
import { Card, PageHeader, Skeleton, StatusPill, Undisclosed } from "@/components/ui";
import { EarningsTrend } from "@/components/charts/earnings-trend";
import { DealUniverse } from "@/components/charts/deal-universe";
import { universePoints } from "@/lib/universe";

export default function DealPage({ params }: PageProps<"/app/deals/[id]">) {
  return (
    <Suspense fallback={<Skeleton rows={2} />}>
      <DealDetail params={params} />
    </Suspense>
  );
}

async function DealDetail({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer();
  const { id } = await params;
  const snap = await getSnapshot(viewer);
  const deal = snap.deals.find((d) => d.id === id);
  if (!deal) notFound();
  const inquiry = inquiryByDeal(snap.inquiries).get(deal.id);
  const pool = dealMetricPool(snap.deals);
  const e = headlineEarnings(deal);
  const today = todayISO();
  const { points, missing } = universePoints(snap.deals);
  const plotted = points.some((p) => p.id === deal.id);

  const trend = [
    deal.earnings2024 != null && { label: "FY24", value: deal.earnings2024 },
    deal.earnings2025 != null && { label: "FY25", value: deal.earnings2025 },
    deal.ttmEarnings != null && { label: "TTM", value: deal.ttmEarnings },
  ].filter(Boolean) as { label: string; value: number }[];
  const growth =
    deal.earnings2024 && deal.earnings2025 ? (deal.earnings2025 - deal.earnings2024) / Math.abs(deal.earnings2024) : null;

  return (
    <>
      <Link href="/app/pipeline" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink mb-3">
        <ArrowLeft size={14} /> Pipeline
      </Link>
      <PageHeader
        title={deal.name}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusPill status={deal.status} size="md" />
            <span>{[deal.location ?? "Location undisclosed", deal.industry, deal.region].filter(Boolean).join(" · ")}</span>
            {deal.dateReceived && <span className="text-muted">CIM {shortDate(deal.dateReceived)}</span>}
          </span>
        }
        snapshot={snap}
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {deal.driveUrl && (
          <a href={deal.driveUrl} target="_blank" rel="noreferrer" className="btn-primary">
            <FolderOpen size={16} /> Open in Drive
          </a>
        )}
        {deal.cimPath && (
          <a href={`/api/files?path=${encodeURIComponent(deal.cimPath)}`} target="_blank" rel="noreferrer" className="btn-primary">
            <FolderOpen size={16} /> Open CIM
          </a>
        )}
        {deal.cimLink && (
          <a href={deal.cimLink} target="_blank" rel="noreferrer" className="btn-primary">
            <FolderOpen size={16} /> Open data room
          </a>
        )}
        {deal.notionUrl && (
          <a href={deal.notionUrl} target="_blank" rel="noreferrer" className="btn-ghost">
            <ExternalLink size={16} /> Open in Notion
          </a>
        )}
        <Link href={`/app/compare?ids=${deal.id}`} className="btn-ghost">
          <GitCompareArrows size={16} /> Compare
        </Link>
        {inquiry?.listingUrl && (
          <a href={inquiry.listingUrl} target="_blank" rel="noreferrer" className="btn-ghost">
            <ExternalLink size={16} /> Listing
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4 mb-4">
        <MetricTile label="Asking price" value={deal.asking} fmt={money} rank={deal.asking != null ? { p: percentileRank(deal.asking, pool.asking), text: "pricier than" } : undefined} />
        <MetricTile
          label={`${deal.earningsType ?? "Earnings"}${e.period ? ` · ${e.period}` : ""}`}
          value={e.value}
          fmt={money}
          rank={e.value != null ? { p: percentileRank(e.value, pool.earnings), text: "bigger than" } : undefined}
        />
        <MetricTile label="Revenue · FY25" value={deal.revenue2025} fmt={money} />
        <MetricTile
          label="Multiple"
          value={deal.multiple}
          fmt={multipleStr}
          missingAsDash
          rank={deal.multiple != null ? { p: 1 - percentileRank(deal.multiple, pool.multiples) - 1 / Math.max(1, pool.multiples.length), text: "cheaper than" } : undefined}
        />
        <MetricTile
          label="Margin"
          value={deal.margin}
          fmt={(v) => pct(v, 1)}
          missingAsDash
          rank={deal.margin != null ? { p: percentileRank(deal.margin, pool.margins), text: "higher than" } : undefined}
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card eyebrow="Earnings" title={growth != null ? `FY24 → FY25 ${growth >= 0 ? "+" : ""}${pct(growth, 0)}` : "By period"}>
          {trend.length >= 1 ? (
            <EarningsTrend items={trend} type={deal.earningsType ?? "Earnings"} />
          ) : (
            <div className="h-[170px] grid place-items-center">
              <Undisclosed label="Earnings undisclosed" />
            </div>
          )}
        </Card>
        <Card
          className="lg:col-span-2"
          source="cims"
          eyebrow="Where it sits"
          title="Against every CIM you've received"
          action={<span className="text-xs text-muted">{missing} not plotted (undisclosed)</span>}
        >
          {plotted ? (
            <DealUniverse points={points} highlight={[deal.id]} height={260} compact />
          ) : (
            <div className="h-[260px] grid place-items-center text-sm text-muted text-center px-6">
              This deal isn&apos;t on the chart because its asking price or earnings is undisclosed.
            </div>
          )}
        </Card>
      </div>

      {(deal.aiSummary || deal.aiRedFlags?.length || deal.buyBoxScore != null) && (
        <div className="grid lg:grid-cols-3 gap-4 mb-4">
          <Card className="lg:col-span-2" source="cims" eyebrow="AI read of the CIM" title="Summary">
            {deal.aiSummary ? (
              <p className="text-ink-2 leading-relaxed whitespace-pre-line">{deal.aiSummary}</p>
            ) : (
              <p className="text-sm text-muted">No summary yet.</p>
            )}
            <p className="text-[11px] text-muted mt-3">Generated by AI from the CIM text. Check the numbers against the CIM before relying on them.</p>
          </Card>
          <div className="space-y-4">
            {deal.buyBoxScore != null && (
              <Card eyebrow="Buy box" title={`${deal.buyBoxScore}/100 match`}>
                <div className="h-1.5 rounded-full bg-surface-3 overflow-hidden">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${deal.buyBoxScore}%` }} />
                </div>
                {deal.buyBoxReason && <p className="text-sm text-ink-2 mt-3">{deal.buyBoxReason}</p>}
              </Card>
            )}
            <Card eyebrow="Red flags" title={deal.aiRedFlags?.length ? `${deal.aiRedFlags.length} to check` : "None found"}>
              <ul className="space-y-3">
                {(deal.aiRedFlags ?? []).map((f, i) => (
                  <li key={i} className="text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className={`size-2 rounded-full ${f.severity === "high" ? "bg-critical" : f.severity === "medium" ? "bg-serious" : "bg-warning"}`}
                      />
                      <span className="font-medium text-ink">{f.flag}</span>
                      <span className="text-[11px] text-muted">{f.severity}</span>
                    </div>
                    <div className="text-ink-2 mt-0.5 pl-4">{f.detail}</div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <Card eyebrow="Business" title="Description">
            {deal.description ? (
              <p className="text-ink-2 leading-relaxed whitespace-pre-line">{deal.description}</p>
            ) : (
              <p className="text-muted text-sm">No description yet.</p>
            )}
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5 text-sm">
              <Fact k="Real estate" v={deal.realEstate} />
              <Fact k="Region" v={deal.region} />
              <Fact k="Industry" v={deal.industry} />
              {inquiry?.reasonForSelling && <Fact k="Reason for selling" v={inquiry.reasonForSelling} />}
              {inquiry && (inquiry.franchise || inquiry.homeBased) && (
                <Fact k="Type" v={[inquiry.franchise && "Franchise", inquiry.homeBased && "Home-based"].filter(Boolean).join(", ")} />
              )}
            </dl>
          </Card>
          {deal.notes && (
            <Card eyebrow="Red flags / notes" title={<span className="inline-flex items-center gap-2"><TriangleAlert size={16} className="text-serious" /> Watch-outs</span>}>
              <p className="text-ink-2 leading-relaxed whitespace-pre-line">{deal.notes}</p>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          {deal.nextDeadline && <DeadlineCard deal={deal} today={today} />}
          <Card eyebrow="Broker" title={deal.broker ?? "Broker"}>
            <div className="text-sm text-ink-2 -mt-2 mb-4">{deal.brokerFirm ?? "Firm not listed"}</div>
            <div className="flex flex-wrap gap-2">
              {deal.brokerPhone && (
                <a href={`tel:${deal.brokerPhone}`} className="btn-ghost">
                  <Phone size={15} /> {deal.brokerPhone}
                </a>
              )}
              {deal.brokerEmail && (
                <a href={`mailto:${deal.brokerEmail}`} className="btn-ghost">
                  <Mail size={15} /> Email
                </a>
              )}
              {!deal.brokerPhone && !deal.brokerEmail && <span className="text-sm text-muted">No contact details</span>}
            </div>
          </Card>
          <OutreachTimeline inquiry={inquiry} deal={deal} />
        </div>
      </div>
    </>
  );
}

function MetricTile({
  label,
  value,
  fmt,
  rank,
  missingAsDash,
}: {
  label: string;
  value: number | null;
  fmt: (v: number) => string;
  rank?: { p: number; text: string };
  missingAsDash?: boolean;
}) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="eyebrow truncate">{label}</div>
      <div className="mt-2 text-[26px] sm:text-[30px] font-semibold tracking-tight leading-none tabular">
        {value != null ? fmt(value) : missingAsDash ? <span className="text-muted">—</span> : <Undisclosed />}
      </div>
      {rank && value != null && (
        <div className="mt-3">
          <div className="h-1.5 rounded-full bg-surface-3 overflow-hidden">
            <div className="h-full rounded-full bg-s1" style={{ width: `${Math.round(Math.max(0, Math.min(1, rank.p)) * 100)}%` }} />
          </div>
          <div className="text-xs text-ink-2 mt-1.5">
            {rank.text} {Math.round(Math.max(0, Math.min(1, rank.p)) * 100)}% of CIMs
          </div>
        </div>
      )}
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string | null | undefined }) {
  return (
    <div>
      <dt className="eyebrow">{k}</dt>
      <dd className="mt-1 text-ink">{v || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

function DeadlineCard({ deal, today }: { deal: Deal; today: string }) {
  const days = daysBetween(today, deal.nextDeadline!);
  const urgent = days <= 3;
  return (
    <section className={`card p-5 ${urgent ? "ring-1 ring-serious/50" : "ring-1 ring-accent/30"}`}>
      <div className="eyebrow flex items-center gap-1.5">
        <CalendarClock size={13} /> Next deadline
      </div>
      <div className={`text-3xl font-semibold mt-2 ${urgent ? "text-serious" : ""}`}>{relDays(days)}</div>
      <div className="text-sm text-ink-2 mt-1 leading-relaxed">
        {shortDate(deal.nextDeadline)} · {deal.deadlineNote ?? "Deadline"}
      </div>
    </section>
  );
}

function OutreachTimeline({ inquiry, deal }: { inquiry?: Inquiry; deal: Deal }) {
  const steps: { label: string; date: string | null }[] = inquiry
    ? [
        { label: "Inquiry sent", date: inquiry.dateInquired },
        { label: "NDA signed", date: inquiry.dateNdaSigned },
        { label: "CIM received", date: inquiry.dateCimReceived ?? deal.dateReceived },
      ]
    : [{ label: "CIM received", date: deal.dateReceived }];
  return (
    <Card source={inquiry ? "outreach" : "cims"} eyebrow="Timeline" title={inquiry ? "From BizBuySell inquiry" : "Received directly"}>
      <ol className="relative ml-1">
        {steps.map((s, i) => {
          const prev = steps[i - 1]?.date;
          const gap = prev && s.date ? daysBetween(prev, s.date) : null;
          return (
            <li key={s.label} className="pl-6 pb-4 last:pb-0 relative">
              {i < steps.length - 1 && <span className="absolute left-[5px] top-3 bottom-0 w-px bg-line-strong" />}
              <span className={`absolute left-0 top-1.5 size-[11px] rounded-full border-2 ${s.date ? "bg-s1 border-s1" : "border-line-strong bg-surface"}`} />
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">{s.label}</span>
                <span className="text-sm tabular text-ink-2">{s.date ? shortDate(s.date) : "—"}</span>
              </div>
              {gap != null && gap >= 0 && <div className="text-xs text-muted">+{gap} days</div>}
            </li>
          );
        })}
      </ol>
      {inquiry?.outreachPath && <div className="text-xs text-muted mt-3">Outreach path: {inquiry.outreachPath}</div>}
    </Card>
  );
}
