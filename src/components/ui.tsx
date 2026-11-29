import type { ReactNode } from "react";
import { STATUS_GROUP, type DealStatus, type Snapshot } from "@/lib/models";
import { money, timeAgo, UNDISCLOSED } from "@/lib/format";
import { FileText, Send } from "lucide-react";
import { LogoutButton, RefreshButton, ThemeToggle } from "./header-controls";
import { DEMO } from "@/lib/mode";

/** Where a number comes from: the CIMs in the Pipeline DB, or the BizBuySell outreach tracker. */
export type Source = "cims" | "outreach" | "both";
export function SourceTag({ source }: { source: Source }) {
  const label = source === "cims" ? "CIMs" : source === "outreach" ? "Outreach" : "CIMs + Outreach";
  const title =
    source === "cims"
      ? "From CIMs you've received (ETA Deal Pipeline)"
      : source === "outreach"
        ? "From BizBuySell listings you inquired on (Outreach Tracker)"
        : "Combines CIMs received and outreach";
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-[1px] text-[10px] font-semibold tracking-normal normal-case border ${
        source === "outreach" ? "border-line text-ink-2 bg-surface-2" : source === "cims" ? "border-transparent text-accent bg-accent-soft" : "border-line text-ink-2"
      }`}
    >
      {source !== "outreach" && <FileText size={10} strokeWidth={2.4} />}
      {source !== "cims" && <Send size={10} strokeWidth={2.4} />}
      {label}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  snapshot,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  snapshot?: Snapshot;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight">{title}</h1>
        {subtitle && <p className="text-ink-2 mt-1">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">
        {children}
        {snapshot && <Freshness snapshot={snapshot} />}
        <RefreshButton />
        <ThemeToggle />
        {!DEMO && <LogoutButton />}
      </div>
    </header>
  );
}

function Freshness({ snapshot }: { snapshot: Snapshot }) {
  const ago = timeAgo(snapshot.fetchedAt);
  return (
    <div className="hidden md:flex items-center gap-2 text-xs text-muted mr-1">
      <span className={`size-2 rounded-full ${snapshot.source === "demo" ? "bg-warning" : "bg-good"}`} />
      {snapshot.source === "demo" ? "Demo data" : "Notion"} · {ago}
    </div>
  );
}

export function Card({
  title,
  eyebrow,
  action,
  children,
  className = "",
  pad = true,
  source,
}: {
  title?: ReactNode;
  eyebrow?: ReactNode;
  source?: Source;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  pad?: boolean;
}) {
  return (
    <section className={`card ${pad ? "p-5" : ""} ${className}`}>
      {(title || eyebrow || action || source) && (
        <div className={`flex items-start justify-between gap-3 ${pad ? "mb-4" : "p-5 pb-0 mb-4"}`}>
          <div>
            {(eyebrow || source) && (
              <div className="eyebrow mb-1 flex items-center gap-2">
                {eyebrow}
                {source && <SourceTag source={source} />}
              </div>
            )}
            {title && <h2 className="font-semibold text-[15px] text-ink">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Undisclosed({ label = UNDISCLOSED }: { label?: string }) {
  return <span className="chip-undisclosed">{label}</span>;
}

/** Money or the Undisclosed chip. */
export function Money({ value, className = "" }: { value: number | null | undefined; className?: string }) {
  if (value == null) return <Undisclosed />;
  return <span className={`tabular ${className}`}>{money(value)}</span>;
}

const GROUP_CLASS = {
  active: "bg-[var(--tint-active)] text-s1 border-[color-mix(in_oklab,var(--s1)_35%,transparent)]",
  bidding: "bg-[var(--tint-bidding)] text-s2 border-[color-mix(in_oklab,var(--s2)_35%,transparent)]",
  closed: "bg-surface-2 text-muted border-line",
} as const;

export function StatusPill({ status, size = "sm" }: { status: DealStatus; size?: "sm" | "md" }) {
  const g = STATUS_GROUP[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${GROUP_CLASS[g]} ${
        size === "md" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"
      }`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  accent,
  icon,
  className = "",
  source,
}: {
  label: string;
  source?: Source;
  value: ReactNode;
  sub?: ReactNode;
  accent?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`card p-4 sm:p-5 relative overflow-hidden ${accent ? "ring-1 ring-accent/40" : ""} ${className}`}>
      <div className="flex items-center justify-between">
        <div className="eyebrow">{label}</div>
        <div className="flex items-center gap-2">
          {source && <SourceTag source={source} />}
          {icon && <div className="text-muted">{icon}</div>}
        </div>
      </div>
      <div className="mt-2 text-[30px] sm:text-[34px] font-semibold tracking-tight leading-none">{value}</div>
      {sub && <div className="mt-2 text-xs text-ink-2">{sub}</div>}
    </div>
  );
}

export function Delta({ now, prev, unit = "" }: { now: number; prev: number; unit?: string }) {
  const d = now - prev;
  if (d === 0) return <span className="text-muted">same as last week</span>;
  const up = d > 0;
  return (
    <span>
      <span className={up ? "text-good" : "text-serious"}>
        {up ? "▲" : "▼"} {Math.abs(d)}
        {unit}
      </span>{" "}
      <span className="text-muted">vs last week</span>
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-sm text-muted py-6 text-center">{children}</div>;
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-9 w-56 rounded-lg bg-surface-2" />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-surface" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-64 rounded-2xl bg-surface" />
      ))}
    </div>
  );
}
