import Link from "next/link";
import { headlineEarnings, type Deal } from "@/lib/models";
import { money, multipleStr } from "@/lib/format";
import { StatusPill, Undisclosed } from "./ui";

export function DealRow({ deal, right }: { deal: Deal; right?: React.ReactNode }) {
  const e = headlineEarnings(deal);
  return (
    <Link
      href={`/app/deals/${deal.id}`}
      className="flex items-center gap-3 rounded-xl px-3 py-2.5 -mx-3 hover:bg-surface-2 transition"
    >
      <div className="min-w-0 flex-1">
        <div className="font-medium truncate">{deal.name}</div>
        <div className="text-xs text-muted truncate">
          {[deal.location, deal.industry].filter(Boolean).join(" · ") || "Location undisclosed"}
        </div>
      </div>
      <div className="hidden sm:block text-right text-sm tabular">
        {deal.asking != null ? money(deal.asking) : <Undisclosed />}
        <div className="text-xs text-muted">
          {e.value != null ? `${money(e.value)} ${deal.earningsType ?? ""}` : "earnings undisclosed"}
        </div>
      </div>
      {right ?? <StatusPill status={deal.status} />}
    </Link>
  );
}

export function MultipleBadge({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted">—</span>;
  return <span className="tabular font-medium">{multipleStr(value)}</span>;
}
