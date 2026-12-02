import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireViewer } from "@/lib/session";
import { getSnapshot } from "@/lib/data";
import { STATUS_GROUP, headlineEarnings } from "@/lib/models";
import { dealMetricPool, weeklySeries } from "@/lib/analytics";
import { money, multipleStr, todayISO } from "@/lib/format";
import { universePoints } from "@/lib/universe";
import { Card, PageHeader, Skeleton, Stat } from "@/components/ui";
import { DealUniverse } from "@/components/charts/deal-universe";
import { IndustryBars, MultipleHistogram, StateMap, WeeklyDeals } from "@/components/charts/insight-charts";

export const metadata: Metadata = { title: "Insights" };

export default function InsightsPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Insights />
    </Suspense>
  );
}

function median(xs: number[]) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

async function Insights() {
  const viewer = await requireViewer();
  const snap = await getSnapshot(viewer);
  const { deals } = snap;
  const { points, missing } = universePoints(deals);
  const pool = dealMetricPool(deals);

  const noAsk = deals.filter((d) => d.asking == null).length;
  const noEarn = deals.filter((d) => headlineEarnings(d).value == null).length;
  const undisclosedDeals = deals
    .filter((d) => d.asking == null || headlineEarnings(d).value == null)
    .sort((a, b) => Number(STATUS_GROUP[a.status] === "closed") - Number(STATUS_GROUP[b.status] === "closed"));

  const counts: Record<string, number> = {};
  const active: Record<string, number> = {};
  let noState = 0;
  for (const d of deals) {
    if (!d.state) {
      noState++;
      continue;
    }
    counts[d.state] = (counts[d.state] ?? 0) + 1;
    if (STATUS_GROUP[d.status] !== "closed") active[d.state] = (active[d.state] ?? 0) + 1;
  }
  const topStates = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const ind = new Map<string, { industry: string; open: number; closed: number }>();
  for (const d of deals) {
    const k = d.industry ?? "Other";
    const r = ind.get(k) ?? { industry: k, open: 0, closed: 0 };
    if (STATUS_GROUP[d.status] === "closed") r.closed++;
    else r.open++;
    ind.set(k, r);
  }
  const industries = [...ind.values()].sort((a, b) => b.open + b.closed - (a.open + a.closed));

  const edges = [0, 1, 2, 3, 4, 5, 6, 8];
  const mBuckets = edges.map((lo, i) => {
    const hi = edges[i + 1];
    return {
      label: hi == null ? `${lo}×+` : `${lo}–${hi}×`,
      count: pool.multiples.filter((m) => m >= lo && (hi == null || m < hi)).length,
    };
  });
  const medMultiple = median(pool.multiples);
  const medEarnings = median(pool.earnings);
  const medAsking = median(pool.asking);
  const weeks = weeklySeries(deals, (d) => d.dateReceived, 26, todayISO());

  return (
    <>
      <PageHeader title="Insights" subtitle={`Based on the ${deals.length} CIMs you've received, not the outreach listings`} snapshot={snap} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4">
        <Stat source="cims" label="Median multiple" value={multipleStr(medMultiple)} sub={<span className="text-muted">of {pool.multiples.length} CIMs with a multiple</span>} />
        <Stat source="cims" label="Median earnings" value={money(medEarnings, { undisclosed: "—" })} sub={<span className="text-muted">SDE / EBITDA from CIMs</span>} />
        <Stat source="cims" label="Median asking" value={money(medAsking, { undisclosed: "—" })} sub={<span className="text-muted">{pool.asking.length} CIMs disclosed it</span>} />
        <Stat source="cims" label="Undisclosed" value={missing} sub={<span className="text-muted">{noAsk} no asking · {noEarn} no earnings</span>} />
      </div>

      <div className="grid xl:grid-cols-4 gap-4 mb-4">
        <Card
          className="xl:col-span-3"
          source="cims"
          eyebrow="Deal universe"
          title="Asking price vs. earnings"
          action={<span className="text-xs text-muted">dashed lines = constant multiple · tap a dot to open</span>}
        >
          <DealUniverse points={points} height={460} />
          <p className="text-xs text-muted mt-1">{missing} CIMs not plotted because asking price or earnings is undisclosed.</p>
        </Card>
        <Card source="cims" eyebrow="Not on the chart" title={`${undisclosedDeals.length} undisclosed`}>
          <ul className="space-y-1 max-h-[470px] overflow-y-auto scroll-x -mr-2 pr-2">
            {undisclosedDeals.map((d) => {
              const e = headlineEarnings(d).value;
              return (
                <li key={d.id}>
                  <Link href={`/app/deals/${d.id}`} className="block rounded-lg px-2 py-1.5 -mx-2 hover:bg-surface-2">
                    <div className={`text-sm truncate ${STATUS_GROUP[d.status] === "closed" ? "text-ink-2" : "font-medium"}`}>{d.name}</div>
                    <div className="text-xs text-muted tabular">
                      {d.asking != null ? money(d.asking) : "Asking undisclosed"} · {e != null ? money(e) : "Earnings undisclosed"}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <div className="grid lg:grid-cols-5 gap-4 mb-4">
        <Card className="lg:col-span-3" source="cims" eyebrow="Geography" title="Where the deals are" action={noState ? <span className="text-xs text-muted">{noState} without a state</span> : null}>
          <StateMap counts={counts} active={active} />
        </Card>
        <Card className="lg:col-span-2" source="cims" eyebrow="Top states" title="Most deal flow">
          <ul className="space-y-3">
            {topStates.map(([st, c]) => (
              <li key={st}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{st}</span>
                  <span className="tabular text-ink-2">
                    {c} {active[st] ? <span className="text-s1">· {active[st]} active</span> : null}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                  <div className="h-full rounded-full bg-s1" style={{ width: `${(c / topStates[0][1]) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card source="cims" eyebrow="Industries" title="Deal mix">
          <IndustryBars rows={industries} />
        </Card>
        <div className="space-y-4">
          <Card source="cims" eyebrow="Valuation" title="Asking multiples" action={<span className="text-xs text-muted">median {multipleStr(medMultiple)}</span>}>
            <MultipleHistogram buckets={mBuckets} median={medMultiple} />
          </Card>
          <Card source="cims" eyebrow="Deal flow" title="CIMs received per week" action={<span className="text-xs text-muted">26 weeks</span>}>
            <WeeklyDeals weeks={weeks.map((w) => w.week)} counts={weeks.map((w) => w.count)} />
          </Card>
        </div>
      </div>
    </>
  );
}
