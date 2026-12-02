"use client";

import { useState, useTransition } from "react";
import { Send, Sparkles } from "lucide-react";
import { askPipeline } from "./actions";

const EXAMPLES = [
  "Which active deals are under 4x?",
  "What are my three cheapest deals by multiple?",
  "Which deals have the most red flags?",
  "How many CIMs did I get this month, and in which industries?",
];

type Turn = { q: string; a?: string; error?: string; note?: string };

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const ask = (question: string) =>
    start(async () => {
      setTurns((t) => [...t, { q: question }]);
      setQ("");
      const r = await askPipeline(question);
      setTurns((t) => {
        const copy = [...t];
        copy[copy.length - 1] = {
          q: question,
          a: r.text,
          error: r.error,
          note: r.total && r.rows && r.rows < r.total ? `Looked at your ${r.rows} newest of ${r.total} deals.` : undefined,
        };
        return copy;
      });
    });
  return (
    <div>
      {turns.length === 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {EXAMPLES.map((e) => (
            <button key={e} onClick={() => ask(e)} disabled={pending} className="btn-ghost h-9 text-sm">
              <Sparkles size={14} className="text-accent" /> {e}
            </button>
          ))}
        </div>
      )}
      <div className="space-y-4 mb-4">
        {turns.map((t, i) => (
          <div key={i} className="space-y-2">
            <div className="ml-auto max-w-[80%] w-fit rounded-2xl bg-accent-soft px-4 py-2 text-sm text-ink">{t.q}</div>
            <div className="max-w-[90%] rounded-2xl bg-surface-2 px-4 py-3 text-sm">
              {t.a ? (
                <pre className="whitespace-pre-wrap font-sans text-ink-2 leading-relaxed">{t.a}</pre>
              ) : t.error ? (
                <span className="text-critical">{t.error}</span>
              ) : (
                <span className="text-muted">Thinking…</span>
              )}
              {t.note && <div className="text-[11px] text-muted mt-2">{t.note}</div>}
            </div>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) ask(q);
        }}
        className="flex gap-2"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask about your deals…"
          className="flex-1 h-11 rounded-xl bg-surface-2 border border-line px-4 text-sm outline-none focus:border-accent"
        />
        <button disabled={pending || !q.trim()} className="btn-primary h-11 disabled:opacity-50">
          <Send size={15} /> Ask
        </button>
      </form>
      <p className="text-[11px] text-muted mt-2">Answers come from your own deal data via AI. Double-check numbers before acting on them.</p>
    </div>
  );
}
