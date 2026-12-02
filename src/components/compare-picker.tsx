"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, X } from "lucide-react";
import type { StatusGroup } from "@/lib/models";

export type PickItem = { id: string; name: string; sub: string; group: StatusGroup };

export function ComparePicker({ items, selected }: { items: PickItem[]; selected: string[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(selected.length === 0);
  const go = (ids: string[]) => router.push(ids.length ? `/app/compare?ids=${ids.join(",")}` : "/app/compare");
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items
      .filter((i) => !selected.includes(i.id))
      .filter((i) => !needle || `${i.name} ${i.sub}`.toLowerCase().includes(needle))
      .sort((a, b) => rank(a.group) - rank(b.group))
      .slice(0, needle ? 30 : 12);
  }, [items, q, selected]);
  const full = selected.length >= 4;

  return (
    <div className="card p-4 mb-4">
      <div className="flex flex-wrap items-center gap-2">
        {selected.map((id) => (
          <span key={id} className="inline-flex items-center gap-2 h-9 pl-3 pr-1.5 rounded-full bg-surface-2 border border-line text-sm max-w-[260px]">
            <span className="truncate">{byId.get(id)?.name ?? "Unknown deal"}</span>
            <button
              onClick={() => go(selected.filter((x) => x !== id))}
              className="size-6 grid place-items-center rounded-full hover:bg-surface-3 text-muted"
              aria-label="Remove from comparison"
            >
              <X size={14} />
            </button>
          </span>
        ))}
        {!full && (
          <button onClick={() => setOpen((o) => !o)} className="btn-ghost h-9">
            <Plus size={15} /> Add deal
          </button>
        )}
        <span className="ml-auto text-xs text-muted">{selected.length}/4 selected</span>
      </div>
      {open && !full && (
        <div className="mt-3">
          <label className="relative block">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search all deals (active ones first)"
              className="w-full h-10 rounded-xl bg-surface-2 border border-line pl-9 pr-3 text-sm outline-none focus:border-accent"
            />
          </label>
          <ul className="mt-2 grid sm:grid-cols-2 gap-1 max-h-72 overflow-y-auto scroll-x">
            {results.map((i) => (
              <li key={i.id}>
                <button
                  onClick={() => {
                    go([...selected, i.id]);
                    setQ("");
                    setOpen(false);
                  }}
                  className="w-full text-left rounded-lg px-3 py-2 hover:bg-surface-2 flex items-center gap-2"
                >
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ background: i.group === "active" ? "var(--s1)" : i.group === "bidding" ? "var(--s2)" : "var(--context)" }}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm truncate">{i.name}</span>
                    <span className="block text-xs text-muted truncate">{i.sub}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function rank(g: StatusGroup) {
  return g === "bidding" ? 0 : g === "active" ? 1 : 2;
}
