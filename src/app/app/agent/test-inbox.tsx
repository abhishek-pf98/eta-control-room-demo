"use client";

import { useState, useTransition } from "react";
import { FileText, FlaskConical } from "lucide-react";
import { runTestEmail, type TestResult } from "./actions";

const SAMPLES = [
  { kind: "nda", label: "Broker sends an NDA" },
  { kind: "pof", label: "Broker asks for proof of funds" },
  { kind: "cim", label: "Broker sends a CIM" },
  { kind: "question", label: "Broker asks questions" },
  { kind: "alert", label: "Listing alert email" },
] as const;

export function TestInbox({ demo }: { demo: boolean }) {
  const [res, setRes] = useState<TestResult | null>(null);
  const [which, setWhich] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <p className="text-sm text-ink-2 mb-3">
        Send a made-up broker email through the real agent. Nothing is emailed; you see exactly what it would do and reply.
      </p>
      <div className="flex flex-wrap gap-2">
        {SAMPLES.map((s) => (
          <button
            key={s.kind}
            disabled={demo || pending}
            onClick={() =>
              start(async () => {
                setWhich(s.label);
                setRes(null);
                setRes(await runTestEmail(s.kind));
              })
            }
            className="btn-ghost h-9 text-sm disabled:opacity-50"
          >
            <FlaskConical size={14} /> {s.label}
          </button>
        ))}
      </div>
      {demo && <p className="text-xs text-muted mt-2">Create an account to try the agent on test emails.</p>}
      {pending && <p className="text-sm text-muted mt-4">Running &ldquo;{which}&rdquo;… (the AI takes a few seconds)</p>}
      {res && !pending && (
        <div className="mt-4 rounded-xl bg-surface-2 p-4 space-y-3 text-sm">
          {res.error ? (
            <p className="text-critical">{res.error}</p>
          ) : (
            <>
              <div>
                <span className="text-muted">The AI read it as:</span> <span className="font-semibold text-ink">{res.category}</span>
                {res.reason && <span className="text-muted"> · {res.reason}</span>}
              </div>
              {res.actions?.filter((a) => a.kind !== "test_reply").map((a, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className={`mt-1.5 size-2 rounded-full ${a.status === "needs_you" ? "bg-serious" : a.status === "failed" ? "bg-critical" : "bg-good"}`} />
                  <span className="flex-1">{a.summary}</span>
                  {a.file_path && (
                    <a href={`/api/files?path=${encodeURIComponent(a.file_path)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent font-medium whitespace-nowrap">
                      <FileText size={14} /> Open file
                    </a>
                  )}
                </div>
              ))}
              {res.replies?.map((r, i) => (
                <div key={i} className="rounded-lg border border-line bg-surface p-3">
                  <div className="text-xs text-muted">
                    Reply to {r.to} · {r.subject}
                    {r.files.length ? ` · attached: ${r.files.join(", ")}` : ""}
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap font-sans text-ink-2">{r.body}</pre>
                </div>
              ))}
              {!res.replies?.length && !res.actions?.length && <p className="text-muted">No action needed for this email.</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
