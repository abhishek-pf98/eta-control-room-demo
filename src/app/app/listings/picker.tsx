"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { ExternalLink, Send } from "lucide-react";
import { addListing, reachOut, skipListings } from "./actions";
import { money } from "@/lib/format";

export type ListingRow = {
  id: string;
  title: string;
  url: string | null;
  location: string | null;
  asking: number | null;
  cash_flow: number | null;
  score: number;
  reason: string;
  status: string;
  status_note?: string | null;
  found_on: string;
};

const STATUS_LABEL: Record<string, string> = {
  new: "New",
  selected: "Queued",
  reached_out: "Contacted",
  skipped: "Skipped",
  needs_you: "Needs you",
};

export function ListingPicker({ rows, demo }: { rows: ListingRow[]; demo: boolean }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"new" | "all">("new");
  const shown = useMemo(() => (tab === "new" ? rows.filter((r) => r.status === "new") : rows), [rows, tab]);
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const run = (fn: (ids: string[]) => Promise<{ ok?: string; error?: string } | undefined>) =>
    start(async () => {
      if (demo) {
        setMsg("Demo: create an account to reach out for real.");
        return;
      }
      const r = await fn([...picked]);
      setMsg(r?.error ?? r?.ok ?? null);
      setPicked(new Set());
    });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {(["new", "all"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`h-8 px-3 rounded-full text-xs font-medium border ${tab === t ? "bg-ink text-page border-ink" : "border-line text-ink-2"}`}
          >
            {t === "new" ? `To review ${rows.filter((r) => r.status === "new").length}` : `All ${rows.length}`}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {msg && <span className="text-sm text-ink-2">{msg}</span>}
          <button onClick={() => run(skipListings)} disabled={!picked.size || pending} className="btn-ghost disabled:opacity-40">
            Skip
          </button>
          <button onClick={() => run(reachOut)} disabled={!picked.size || pending} className="btn-primary disabled:opacity-40">
            <Send size={15} /> Reach out to {picked.size || ""} selected
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="text-sm text-muted text-center py-10">Nothing new to review. New listings arrive each morning.</div>
      ) : (
        <ul className="space-y-2">
          {shown.map((r) => (
            <li
              key={r.id}
              className={`card p-4 flex items-start gap-4 cursor-pointer transition ${picked.has(r.id) ? "ring-2 ring-accent" : ""}`}
              onClick={() => r.status === "new" && toggle(r.id)}
            >
              <input
                type="checkbox"
                checked={picked.has(r.id)}
                onChange={() => toggle(r.id)}
                onClick={(e) => e.stopPropagation()}
                disabled={r.status !== "new"}
                className="mt-1 size-4 accent-[var(--accent)]"
                aria-label={`Select ${r.title}`}
              />
              <ScoreBadge score={r.score} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <div className="font-medium leading-snug">{r.title}</div>
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-muted hover:text-ink shrink-0" aria-label="Open listing">
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
                <div className="text-xs text-muted mt-0.5">{r.location ?? "Location undisclosed"}</div>
                <div className="text-xs text-ink-2 mt-1.5">{r.reason}</div>
              </div>
              <div className="text-right text-sm tabular shrink-0">
                <div>{r.asking != null ? money(r.asking) : <span className="text-muted">Undisclosed</span>}</div>
                <div className="text-xs text-muted">{r.cash_flow != null ? `${money(r.cash_flow)} cash flow` : "earnings undisclosed"}</div>
                <div className="text-[11px] mt-1 text-ink-2">{STATUS_LABEL[r.status] ?? r.status}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const tone = score >= 75 ? "bg-accent text-accent-ink" : score >= 50 ? "bg-surface-3 text-ink" : "bg-surface-2 text-muted";
  return (
    <div className={`shrink-0 size-11 rounded-xl grid place-items-center text-sm font-semibold tabular ${tone}`} title="Match with your buy box">
      {score}
    </div>
  );
}

export function AddListingForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(addListing, undefined);
  return (
    <form action={action} className="flex flex-wrap gap-2 items-start">
      <input name="url" placeholder="Paste a listing link" disabled={disabled} className="flex-1 min-w-[220px] h-10 rounded-xl bg-surface-2 border border-line px-3 text-sm outline-none focus:border-accent" />
      <input name="title" placeholder="Title (optional)" disabled={disabled} className="w-48 h-10 rounded-xl bg-surface-2 border border-line px-3 text-sm outline-none focus:border-accent" />
      <input name="location" placeholder="City, ST (optional)" disabled={disabled} className="w-40 h-10 rounded-xl bg-surface-2 border border-line px-3 text-sm outline-none focus:border-accent" />
      <button disabled={disabled || pending} className="btn-ghost disabled:opacity-50">Add</button>
      {state?.error && <p className="w-full text-sm text-critical">{state.error}</p>}
      {state?.ok && <p className="w-full text-sm text-good">{state.ok}</p>}
    </form>
  );
}
