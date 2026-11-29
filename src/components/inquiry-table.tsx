"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { OUTREACH_STAGES, type Inquiry } from "@/lib/models";
import { money, shortDate } from "@/lib/format";

const STAGE_TONE: Record<string, string> = {
  "Inquiry sent": "text-ink-2",
  "NDA received": "text-s1",
  "NDA signed": "text-s1",
  "CIM received": "text-good",
  "Moved to pipeline": "text-good",
  "No response": "text-muted",
  Passed: "text-muted",
};

export function InquiryTable({ inquiries }: { inquiries: Inquiry[] }) {
  const [stage, setStage] = useState<string>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(50);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of inquiries) m.set(i.stage, (m.get(i.stage) ?? 0) + 1);
    return m;
  }, [inquiries]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return inquiries
      .filter((i) => stage === "all" || i.stage === stage)
      .filter((i) => !needle || `${i.name} ${i.location ?? ""} ${i.brokerFirm ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => (b.dateInquired ?? "").localeCompare(a.dateInquired ?? ""));
  }, [inquiries, stage, q]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <div className="flex flex-wrap gap-1.5">
          {["all", ...OUTREACH_STAGES.filter((s) => counts.get(s))].map((s) => (
            <button
              key={s}
              onClick={() => setStage(s)}
              className={`h-8 px-3 rounded-full text-xs font-medium border transition ${
                stage === s ? "bg-ink text-page border-ink" : "border-line text-ink-2 hover:bg-surface-2"
              }`}
            >
              {s === "all" ? `All ${inquiries.length}` : `${s} ${counts.get(s)}`}
            </button>
          ))}
        </div>
        <label className="relative ml-auto w-full sm:w-64">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search listings"
            className="w-full h-9 rounded-xl bg-surface-2 border border-line pl-9 pr-3 text-sm outline-none focus:border-accent"
          />
        </label>
      </div>
      <div className="overflow-x-auto scroll-x -mx-5">
        <table className="w-full text-sm min-w-[760px]">
          <thead>
            <tr className="text-left text-xs text-muted border-b border-line">
              <th className="font-medium py-2 pl-5">Listing</th>
              <th className="font-medium py-2">Asking</th>
              <th className="font-medium py-2">SDE / EBITDA</th>
              <th className="font-medium py-2">Stage</th>
              <th className="font-medium py-2">Inquired</th>
              <th className="font-medium py-2">Broker</th>
              <th className="font-medium py-2 pr-5"></th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((i) => (
              <tr key={i.id} className="border-b border-line last:border-0 hover:bg-surface-2">
                <td className="py-2.5 pl-5 max-w-[280px]">
                  <div className="font-medium truncate">{i.name}</div>
                  <div className="text-xs text-muted truncate">{i.location ?? "Location undisclosed"}</div>
                </td>
                <td className="tabular">{i.asking != null ? money(i.asking) : <span className="text-muted">Undisclosed</span>}</td>
                <td className="tabular">
                  {i.sde ?? i.ebitda ? money((i.sde ?? i.ebitda)!) : <span className="text-muted">Undisclosed</span>}
                </td>
                <td className={`font-medium ${STAGE_TONE[i.stage] ?? ""}`}>{i.stage}</td>
                <td className="tabular text-ink-2">{shortDate(i.dateInquired)}</td>
                <td className="text-ink-2 truncate max-w-[180px]">{i.brokerFirm ?? i.broker ?? "—"}</td>
                <td className="pr-5 text-right">
                  {i.listingUrl && (
                    <a href={i.listingUrl} target="_blank" rel="noreferrer" className="text-muted hover:text-ink inline-flex" aria-label="Open listing">
                      <ExternalLink size={15} />
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button onClick={() => setLimit((l) => l + 100)} className="mt-3 w-full rounded-xl py-2 text-sm text-ink-2 hover:bg-surface-2">
          Show more ({rows.length - limit} left)
        </button>
      )}
    </div>
  );
}
