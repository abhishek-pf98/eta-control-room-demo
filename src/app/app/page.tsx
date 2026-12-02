import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, FileSignature, Hourglass } from "lucide-react";
import { requireViewer } from "@/lib/session";
import { getSnapshot } from "@/lib/data";
import {
  CIM_OVERDUE_DAYS,
  activeDeals,
  countByDay,
  inRange,
  recentlyEdited,
  upcomingDeadlines,
  waitingOn,
  weekWindows,
  weeklySeries,
} from "@/lib/analytics";
import { addDays, daysBetween, relDays, shortDate, todayISO } from "@/lib/format";
import { Card, Delta, Empty, PageHeader, Skeleton, Stat } from "@/components/ui";
import { DealRow } from "@/components/deal-bits";
import { DealFlowCalendar, WeeklyFlowBars } from "@/components/charts/today-charts";

export default function TodayPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const viewer = await requireViewer();
  const snap = await getSnapshot(viewer);
  const { deals, inquiries } = snap;
  const today = todayISO();
  const w = weekWindows(today);

  const inqThis = inquiries.filter((i) => inRange(i.dateInquired, w.thisStart, w.thisEnd)).length;
  const inqLast = inquiries.filter((i) => inRange(i.dateInquired, w.lastStart, w.lastEnd)).length;
  const ndaThis = inquiries.filter((i) => inRange(i.dateNdaSigned, w.thisStart, w.thisEnd)).length;
  const ndaLast = inquiries.filter((i) => inRange(i.dateNdaSigned, w.lastStart, w.lastEnd)).length;
  const cimThis = deals.filter((d) => inRange(d.dateReceived, w.thisStart, w.thisEnd)).length;
  const cimLast = deals.filter((d) => inRange(d.dateReceived, w.lastStart, w.lastEnd)).length;
  const active = activeDeals(deals);
  const deadlines = upcomingDeadlines(deals, today);
  const next = deadlines[0];
  const wait = waitingOn(inquiries, today);

  // "What arrived": today, or the most recent day with activity.
  const latestDay =
    [...inquiries.map((i) => i.dateInquired), ...deals.map((d) => d.dateReceived)]
      .filter((d): d is string => !!d && d <= today)
      .sort()
      .at(-1) ?? today;
  const newInq = inquiries.filter((i) => i.dateInquired === latestDay);
  const newDeals = deals.filter((d) => d.dateReceived === latestDay);

  const cimDays = countByDay(deals, (d) => d.dateReceived);
  const calStart = addDays(today, -7 * 38);
  const calData = [...cimDays.entries()].filter(([d]) => d >= calStart && d <= today) as [string, number][];
  const weeksInq = weeklySeries(inquiries, (i) => i.dateInquired, 12, today);
  const weeksCim = weeklySeries(deals, (d) => d.dateReceived, 12, today);

  const dayLabel = latestDay === today ? "Today" : `Latest activity · ${shortDate(latestDay)}`;

  return (
    <>
      <PageHeader
        title="Today"
        subtitle={new Date().toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          timeZone: "America/New_York",
        })}
        snapshot={snap}
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-4">
        <Stat source="outreach" label="Inquiries this week" value={inqThis} sub={<Delta now={inqThis} prev={inqLast} />} />
        <Stat source="outreach" label="NDAs signed" value={ndaThis} sub={<Delta now={ndaThis} prev={ndaLast} />} />
        <Stat source="cims" label="CIMs received" value={cimThis} sub={<Delta now={cimThis} prev={cimLast} />} />
        <Stat
          source="cims"
          label="Active deals"
          value={active.length}
          sub={<span className="text-muted">of {deals.length} CIMs received</span>}
        />
        <Stat
          className="col-span-2 lg:col-span-1"
          accent={!!next}
          source="cims"
          label="Next deadline"
          value={next ? relDays(daysBetween(today, next.nextDeadline!)) : "—"}
          sub={
            next ? (
              <Link href={`/app/deals/${next.id}`} className="hover:underline line-clamp-2" title={`${next.deadlineNote ?? "Deadline"} · ${next.name}`}>
                {next.deadlineNote ?? "Deadline"} · {next.name}
              </Link>
            ) : (
              <span className="text-muted">No upcoming deadlines</span>
            )
          }
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card
          className="lg:col-span-2"
          source="cims"
          eyebrow="Deal flow"
          title="CIMs received per day"
          action={<span className="text-xs text-muted">last 38 weeks</span>}
        >
          <DealFlowCalendar data={calData} start={calStart} end={today} label="Calendar heatmap of CIMs received per day" />
        </Card>

        <Card source="outreach" eyebrow="Waiting on" title="Your move, or the broker's">
          <div className="grid grid-cols-2 gap-3">
            <Link href="/app/outreach#waiting" className="rounded-2xl bg-surface-2 p-4 hover:ring-1 hover:ring-line-strong transition">
              <FileSignature size={18} className="text-s1" />
              <div className="text-3xl font-semibold mt-3 tabular">{wait.signNda.length}</div>
              <div className="text-xs text-ink-2 mt-1">NDAs to sign</div>
            </Link>
            <Link href="/app/outreach#waiting" className="rounded-2xl bg-surface-2 p-4 hover:ring-1 hover:ring-line-strong transition">
              <Hourglass size={18} className="text-s2" />
              <div className="text-3xl font-semibold mt-3 tabular">{wait.cimOverdueCount}</div>
              <div className="text-xs text-ink-2 mt-1">CIMs overdue ({CIM_OVERDUE_DAYS}+ days)</div>
            </Link>
          </div>
          <div className="mt-4 space-y-2">
            {wait.cimOverdue.slice(0, 3).map((x) => (
              <div key={x.inquiry.id} className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-ink-2">{x.inquiry.name}</span>
                <span className="tabular text-muted whitespace-nowrap">{x.days}d</span>
              </div>
            ))}
          </div>
          <Link href="/app/outreach#waiting" className="mt-4 inline-flex items-center gap-1 text-sm text-accent font-medium">
            Open the list <ArrowRight size={14} />
          </Link>
        </Card>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-4">
        <Card source="both" eyebrow={dayLabel} title={`${newDeals.length} CIMs · ${newInq.length} inquiries`}>
          {newDeals.length === 0 && newInq.length === 0 && <Empty>Nothing new yet.</Empty>}
          {newDeals.length > 3 && <div className="text-xs text-muted mb-1">Showing 3 of {newDeals.length} new CIMs</div>}
          <div className="divide-y divide-[var(--border)]">
            {newDeals.slice(0, 3).map((d) => (
              <DealRow key={d.id} deal={d} />
            ))}
          </div>
          {newInq.length > 0 && (
            <div className="mt-3">
              <div className="eyebrow mb-2">New inquiries</div>
              <ul className="space-y-1.5">
                {newInq.slice(0, 4).map((i) => (
                  <li key={i.id} className="text-sm flex justify-between gap-3">
                    <span className="truncate">{i.name}</span>
                    {i.listingUrl && (
                      <a href={i.listingUrl} target="_blank" rel="noreferrer" className="text-muted hover:text-ink text-xs">
                        listing ↗
                      </a>
                    )}
                  </li>
                ))}
                {newInq.length > 4 && <li className="text-xs text-muted">+{newInq.length - 4} more</li>}
              </ul>
            </div>
          )}
        </Card>

        <Card source="both" eyebrow="12 weeks" title="Outreach vs. deal flow" className="lg:col-span-2">
          <WeeklyFlowBars
            weeks={weeksInq.map((x) => x.week)}
            inquiries={weeksInq.map((x) => x.count)}
            cims={weeksCim.map((x) => x.count)}
          />
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card source="cims" eyebrow="Deadlines" title="Coming up">
          {deadlines.length === 0 ? (
            <Empty>No deadlines on the calendar.</Empty>
          ) : (
            <div>
              {deadlines.slice(0, 6).map((d) => {
                const days = daysBetween(today, d.nextDeadline!);
                return (
                  <DealRow
                    key={d.id}
                    deal={d}
                    right={
                      <div className="text-right whitespace-nowrap">
                        <div className={`text-sm font-semibold tabular ${days <= 3 ? "text-serious" : ""}`}>{relDays(days)}</div>
                        <div className="text-xs text-muted max-w-[180px] truncate" title={d.deadlineNote ?? undefined}>{d.deadlineNote ?? shortDate(d.nextDeadline)}</div>
                      </div>
                    }
                  />
                );
              })}
            </div>
          )}
        </Card>
        <Card source="cims" eyebrow="Recently edited" title="Latest changes in Notion">
          {recentlyEdited(deals).map((d) => (
            <DealRow key={d.id} deal={d} />
          ))}
        </Card>
      </div>
    </>
  );
}
