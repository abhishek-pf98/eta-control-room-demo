import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireViewer } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { Card, Empty, PageHeader, Skeleton } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { TestInbox } from "./test-inbox";

export const metadata: Metadata = { title: "Agent" };

type Action = { id: string; kind: string; status: string; summary: string; created_at: string; file_path?: string | null };

const DEMO_ACTIONS: Action[] = [
  { id: "1", kind: "nda_signed", status: "done", summary: "Signed NDA for Commercial HVAC Services (Dallas) and replied to the broker", created_at: new Date().toISOString() },
  { id: "2", kind: "pof_sent", status: "done", summary: "Sent proof of funds to Harborline Business Brokers (Precision Machining, Nashville)", created_at: new Date().toISOString() },
  { id: "3", kind: "cim_saved", status: "done", summary: "Saved CIM for Dental Lab (Fresno) and added it to your pipeline", created_at: new Date(Date.now() - 864e5).toISOString() },
  { id: "4", kind: "needs_you", status: "needs_you", summary: "Broker sent a DocuSign link for Pool Service & Repair (Tampa). Open it to sign.", created_at: new Date(Date.now() - 864e5).toISOString() },
  { id: "5", kind: "reply_sent", status: "done", summary: "Answered a broker question about your funding for Last-Mile Courier (Charlotte)", created_at: new Date(Date.now() - 2 * 864e5).toISOString() },
];

const LABEL: Record<string, string> = {
  nda_signed: "NDA signed",
  pof_sent: "Proof of funds sent",
  reply_sent: "Reply sent",
  cim_saved: "CIM saved",
  listing_added: "Listing added",
  reach_out: "Reached out",
  needs_you: "Needs you",
  error: "Error",
  test_reply: "Test reply",
};

export default function AgentPage() {
  return (
    <Suspense fallback={<Skeleton rows={1} />}>
      <Agent />
    </Suspense>
  );
}

async function Agent() {
  const viewer = await requireViewer();
  let actions: Action[] = DEMO_ACTIONS;
  if (viewer.kind === "user") {
    const supabase = await supabaseServer();
    const { data } = await supabase
      .from("actions")
      .select("id,kind,status,summary,created_at,file_path")
      .order("created_at", { ascending: false })
      .limit(200);
    actions = data ?? [];
  }
  const needs = actions.filter((a) => a.status === "needs_you");
  const done = actions.filter((a) => a.status !== "needs_you");
  return (
    <>
      <PageHeader title="Agent" subtitle="What your inbox agent did, and what it needs from you." />
      <Card className="mb-4" eyebrow="Test inbox" title="Try the agent on made-up broker emails">
        <TestInbox demo={viewer.kind === "demo"} />
      </Card>
      <div className="grid lg:grid-cols-3 gap-4">
        <Card eyebrow="Needs you" title={`${needs.length} waiting`}>
          {needs.length === 0 ? (
            <Empty>Nothing needs you right now.</Empty>
          ) : (
            <ul className="space-y-2">
              {needs.map((a) => (
                <li key={a.id} className="rounded-xl bg-surface-2 p-3 text-sm">
                  <div className="text-ink">{a.summary}</div>
                  <div className="text-xs text-muted mt-1">{shortDate(a.created_at)}</div>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="lg:col-span-2" eyebrow="Activity" title="Everything the agent did">
          {done.length === 0 ? (
            <Empty>
              No activity yet. <Link href="/app/settings" className="underline">Connect your email and turn the agent on</Link>.
            </Empty>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {done.map((a) => (
                <li key={a.id} className="py-3 flex items-start gap-3 text-sm">
                  <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-ink-2">{LABEL[a.kind] ?? a.kind}</span>
                  <span className="flex-1 text-ink">
                    {a.summary}
                    {a.file_path && (
                      <a href={`/api/files?path=${encodeURIComponent(a.file_path)}`} target="_blank" rel="noreferrer" className="ml-2 text-accent text-xs font-medium">
                        Open file
                      </a>
                    )}
                  </span>
                  <span className="text-xs text-muted whitespace-nowrap">{shortDate(a.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
