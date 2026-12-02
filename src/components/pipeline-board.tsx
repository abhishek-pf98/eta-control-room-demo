"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, ChevronDown, ChevronRight, Search, X } from "lucide-react";
import { DEAL_STATUSES, STATUS_GROUP, headlineEarnings, type Deal, type DealStatus } from "@/lib/models";
import { daysBetween, money, multipleStr, relDays } from "@/lib/format";

const EARN_BANDS = [
  { id: "all", label: "Any earnings", min: -Infinity, max: Infinity },
  { id: "lt500", label: "< $500K", min: -Infinity, max: 500_000 },
  { id: "500-1m", label: "$500K–$1M", min: 500_000, max: 1_000_000 },
  { id: "1-2m", label: "$1M–$2M", min: 1_000_000, max: 2_000_000 },
  { id: "gt2m", label: "$2M+", min: 2_000_000, max: Infinity },
  { id: "undisclosed", label: "Undisclosed", min: NaN, max: NaN },
];

const TINT = {
  active: "var(--tint-active)",
  bidding: "var(--tint-bidding)",
  closed: "var(--tint-closed)",
} as const;
const DOT = { active: "var(--s1)", bidding: "var(--s2)", closed: "var(--muted)" } as const;

const PAGE = 40;

export function PipelineBoard({ deals, today }: { deals: Deal[]; today: string }) {
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("all");
  const [industry, setIndustry] = useState("all");
  const [band, setBand] = useState("all");
  const [collapsed, setCollapsed] = useState<Set<DealStatus>>(new Set());
  const [limits, setLimits] = useState<Record<string, number>>({});

  const regions = useMemo(() => [...new Set(deals.map((d) => d.region).filter(Boolean))].sort() as string[], [deals]);
  const industries = useMemo(() => [...new Set(deals.map((d) => d.industry).filter(Boolean))].sort() as string[], [deals]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const b = EARN_BANDS.find((x) => x.id === band)!;
    return deals.filter((d) => {
      if (region !== "all" && d.region !== region) return false;
      if (industry !== "all" && d.industry !== industry) return false;
      if (band !== "all") {
        const e = headlineEarnings(d).value;
        if (band === "undisclosed") {
          if (e != null) return false;
        } else if (e == null || e < b.min || e >= b.max) return false;
      }
      if (needle) {
        const hay = `${d.name} ${d.location ?? ""} ${d.brokerFirm ?? ""} ${d.broker ?? ""} ${d.industry ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [deals, q, region, industry, band]);

  const columns = useMemo(
    () =>
      DEAL_STATUSES.map((status) => {
        const items = filtered
          .filter((d) => d.status === status)
          .sort((a, b) => (b.dateReceived ?? "").localeCompare(a.dateReceived ?? ""));
        const disclosed = items.filter((d) => d.asking != null);
        return {
          status,
          items,
          total: disclosed.reduce((s, d) => s + (d.asking ?? 0), 0),
          undisclosed: items.length - disclosed.length,
        };
      }),
    [filtered],
  );

  const anyFilter = q || region !== "all" || industry !== "all" || band !== "all";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <label className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search deals, brokers, cities"
            className="w-full h-10 rounded-xl bg-surface border border-line pl-9 pr-3 text-sm outline-none focus:border-accent"
          />
        </label>
        <Select value={region} onChange={setRegion} options={[["all", "All regions"], ...regions.map((r) => [r, r] as [string, string])]} />
        <Select value={industry} onChange={setIndustry} options={[["all", "All industries"], ...industries.map((r) => [r, r] as [string, string])]} />
        <Select value={band} onChange={setBand} options={EARN_BANDS.map((b) => [b.id, b.label] as [string, string])} />
        {anyFilter && (
          <button
            onClick={() => {
              setQ("");
              setRegion("all");
              setIndustry("all");
              setBand("all");
            }}
            className="h-10 px-3 inline-flex items-center gap-1 rounded-xl text-sm text-ink-2 hover:bg-surface-2"
          >
            <X size={14} /> Clear
          </button>
        )}
        <div className="ml-auto text-sm text-muted tabular">
          {filtered.length} of {deals.length} deals
        </div>
      </div>

      <div className="scroll-x overflow-x-auto -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pb-4">
        <div className="flex gap-3 items-start">
          {columns.map((col) => {
            const g = STATUS_GROUP[col.status];
            const isCollapsed = collapsed.has(col.status);
            const limit = limits[col.status] ?? PAGE;
            if (isCollapsed) {
              return (
                <button
                  key={col.status}
                  onClick={() => setCollapsed((s) => new Set([...s].filter((x) => x !== col.status)))}
                  className="shrink-0 w-12 rounded-2xl border border-line py-4 flex flex-col items-center gap-3 hover:border-line-strong"
                  style={{ background: TINT[g] }}
                  title={`Expand ${col.status}`}
                >
                  <ChevronRight size={16} className="text-muted" />
                  <span className="text-sm font-semibold tabular">{col.items.length}</span>
                  <span className="[writing-mode:vertical-rl] rotate-180 text-xs font-medium text-ink-2 whitespace-nowrap">
                    {col.status}
                  </span>
                </button>
              );
            }
            return (
              <section
                key={col.status}
                className="shrink-0 w-[272px] rounded-2xl border border-line p-2"
                style={{ background: TINT[g] }}
              >
                <header className="px-2 pt-1.5 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="size-2 rounded-full shrink-0" style={{ background: DOT[g] }} />
                      <h3 className="font-semibold text-sm truncate">{col.status}</h3>
                      <span className="text-xs text-muted tabular">{col.items.length}</span>
                    </div>
                    <button
                      onClick={() => setCollapsed((s) => new Set([...s, col.status]))}
                      className="text-muted hover:text-ink p-1 rounded-md"
                      title="Collapse column"
                      aria-label={`Collapse ${col.status}`}
                    >
                      <ChevronDown size={14} />
                    </button>
                  </div>
                  <div className="mt-1 text-xs text-ink-2 tabular">
                    {col.total > 0 ? `${money(col.total)} asking` : "No disclosed asking"}
                    {col.undisclosed > 0 && <span className="text-muted"> · {col.undisclosed} undisclosed</span>}
                  </div>
                </header>
                <div className="space-y-2">
                  {col.items.slice(0, limit).map((d) => (
                    <DealCard key={d.id} deal={d} today={today} />
                  ))}
                  {col.items.length > limit && (
                    <button
                      onClick={() => setLimits((l) => ({ ...l, [col.status]: limit + PAGE * 2 }))}
                      className="w-full rounded-xl py-2 text-xs font-medium text-ink-2 hover:bg-surface"
                    >
                      Show {Math.min(PAGE * 2, col.items.length - limit)} more of {col.items.length - limit}
                    </button>
                  )}
                  {col.items.length === 0 && <div className="text-xs text-muted text-center py-6">No deals</div>}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 rounded-xl bg-surface border border-line px-3 text-sm outline-none focus:border-accent text-ink"
    >
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}

function DealCard({ deal, today }: { deal: Deal; today: string }) {
  const e = headlineEarnings(deal);
  const days = deal.nextDeadline ? daysBetween(today, deal.nextDeadline) : null;
  return (
    <Link
      href={`/app/deals/${deal.id}`}
      className="cv-auto block rounded-xl bg-surface border border-line p-3 hover:border-line-strong hover:-translate-y-px transition shadow-[var(--shadow)]"
    >
      <div className="font-medium text-sm leading-snug line-clamp-2">{deal.name}</div>
      <div className="text-xs text-muted mt-0.5 truncate">
        {[deal.location, deal.industry].filter(Boolean).join(" · ") || "Location undisclosed"}
      </div>
      <div className="grid grid-cols-3 gap-1 mt-3 text-xs">
        <Metric label="Asking" value={deal.asking != null ? money(deal.asking) : null} />
        <Metric label={e.period ? `${shortType(deal.earningsType)} ${e.period}` : "Earnings"} value={e.value != null ? money(e.value) : null} />
        <Metric label="Multiple" value={deal.multiple != null ? multipleStr(deal.multiple) : null} dash />
      </div>
      {days != null && days >= 0 && (
        <div
          title={deal.deadlineNote ?? undefined}
          className={`mt-2.5 flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            days <= 3 ? "bg-[color-mix(in_oklab,var(--serious)_18%,transparent)] text-serious" : "bg-surface-2 text-ink-2"
          }`}
        >
          <CalendarClock size={12} className="shrink-0" /> <span className="truncate">{relDays(days)} · {deal.deadlineNote ?? "Deadline"}</span>
        </div>
      )}
    </Link>
  );
}

function shortType(t: string | null): string {
  if (!t) return "Earn.";
  return ({ "Adj EBITDA": "EBITDA", "Cash Flow": "CF", "Op Profit": "Op. profit" } as Record<string, string>)[t] ?? t;
}

function Metric({ label, value, dash }: { label: string; value: string | null; dash?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] text-muted truncate">{label}</div>
      <div className={`tabular font-medium truncate ${value == null ? "text-muted font-normal" : ""}`}>
        {value ?? (dash ? "—" : "Undiscl.")}
      </div>
    </div>
  );
}
