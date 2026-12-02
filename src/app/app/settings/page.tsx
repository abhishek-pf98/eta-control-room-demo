import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Dancing_Script } from "next/font/google";
import { Mail, ShieldCheck } from "lucide-react";
import { requireViewer } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { Card, PageHeader, Skeleton } from "@/components/ui";
import { BuyBoxForm, ProfileForm, ProofOfFundsForm } from "./forms";
import { deleteAccount, saveAgentSwitches } from "./actions";

export const metadata: Metadata = { title: "Settings" };

const signature = Dancing_Script({ subsets: ["latin"], weight: ["600"] });

export default function SettingsPage({ searchParams }: PageProps<"/app/settings">) {
  return (
    <Suspense fallback={<Skeleton rows={2} />}>
      <Settings searchParams={searchParams} />
    </Suspense>
  );
}

const DEMO_PROFILE = {
  full_name: "Demo Buyer",
  legal_name: "Alex Demo",
  title: "Principal",
  company: "Demo Holdings LLC",
  address: "123 Example St, Austin, TX",
  phone: "(555) 010-0000",
  contact_email: "demo@example.com",
  buyer_bio: "Operator looking to buy and run one profitable services business.",
  funding: "SBA 7(a) + personal equity",
  timeline: "Close within 6 months",
};
const DEMO_BUY_BOX = {
  industries: ["Home services", "B2B services", "Manufacturing"],
  states: ["TX", "FL", "NC"],
  min_earnings: 500000,
  max_earnings: 3000000,
  max_multiple: 4.5,
  min_margin: 0.15,
  exclude_keywords: ["franchise", "liquor"],
};

async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const demo = viewer.kind === "demo";

  let profile: Record<string, unknown> = DEMO_PROFILE;
  let buyBox: Record<string, unknown> = DEMO_BUY_BOX;
  let gmail: { google_email: string; status: string; last_checked_at: string | null } | null = null;
  if (!demo) {
    const supabase = await supabaseServer();
    const [p, b] = await Promise.all([
      supabase.from("profiles").select("*").single(),
      supabase.from("buy_boxes").select("*").single(),
    ]);
    profile = p.data ?? {};
    buyBox = b.data ?? {};
    try {
      const { data } = await supabaseAdmin()
        .from("gmail_connections")
        .select("google_email,status,last_checked_at")
        .eq("user_id", viewer.id)
        .maybeSingle();
      gmail = data;
    } catch {
      gmail = null;
    }
  }
  const pv = Object.fromEntries(Object.entries(profile).map(([k, v]) => [k, v == null ? null : String(v)]));
  const on = (k: string) => profile[k] === true;

  return (
    <>
      <PageHeader
        title={sp.welcome ? "Welcome! Let's set you up" : "Settings"}
        subtitle={
          demo ? (
            <>
              This is the demo account. <Link href="/signup" className="underline">Create an account</Link> to set up your own agent.
            </>
          ) : (
            "Your details, buy box and what the agent is allowed to do."
          )
        }
      />

      <div className="grid xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card eyebrow="Step 1" title="Your details (used on NDAs and broker replies)">
            <ProfileForm p={pv} disabled={demo} signatureFont={signature.style.fontFamily} />
          </Card>
          <Card eyebrow="Step 2" title="Buy box (what you're looking to buy)">
            <BuyBoxForm b={buyBox} disabled={demo} />
          </Card>
        </div>

        <div className="space-y-4">
          <Card eyebrow="Step 3" title="Proof of funds">
            <ProofOfFundsForm current={(profile.pof_path as string) ?? null} disabled={demo} />
          </Card>

          <Card eyebrow="Step 4" title={<span className="inline-flex items-center gap-2"><Mail size={16} /> Connect your email</span>}>
            {gmail ? (
              <div className="text-sm">
                <div className="font-medium">{gmail.google_email}</div>
                <div className="text-muted mt-1">
                  Status: {gmail.status}
                  {gmail.last_checked_at ? ` · last checked ${new Date(gmail.last_checked_at).toLocaleString()}` : ""}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-ink-2">
                  Connect the Gmail account brokers write to. The agent reads broker emails and replies from it.
                </p>
                <a
                  href={demo ? undefined : "/api/gmail/connect"}
                  aria-disabled={demo}
                  className={`btn-primary ${demo ? "pointer-events-none opacity-50" : ""}`}
                >
                  Connect Gmail
                </a>
              </div>
            )}
          </Card>

          <Card eyebrow="Step 5" title={<span className="inline-flex items-center gap-2"><ShieldCheck size={16} /> What the agent may do</span>}>
            <form action={saveAgentSwitches} className="space-y-3 text-sm">
              <Toggle name="agent_enabled" label="Agent on" hint="Master switch. Off = the agent only watches and logs." checked={on("agent_enabled")} disabled={demo} />
              <Toggle name="auto_nda" label="Sign NDAs automatically" checked={profile.auto_nda !== false} disabled={demo} />
              <Toggle name="auto_pof" label="Send proof of funds when asked" checked={profile.auto_pof !== false} disabled={demo} />
              <Toggle name="auto_reply" label="Reply to other broker emails" checked={profile.auto_reply !== false} disabled={demo} />
              <button disabled={demo} className="btn-ghost disabled:opacity-50">Save switches</button>
            </form>
          </Card>

          {!demo && (
            <Card eyebrow="Danger zone" title="Delete account">
              <form action={deleteAccount} className="space-y-3 text-sm">
                <p className="text-ink-2">Deletes your account, deals, files and email connection. Type DELETE to confirm.</p>
                <input name="confirm" className="w-full rounded-xl bg-surface-2 border border-line px-3.5 py-2.5 outline-none focus:border-critical" />
                {sp.delete === "confirm" && <p className="text-critical">Type DELETE exactly to confirm.</p>}
                <button className="h-10 px-4 rounded-xl border border-critical/50 text-critical font-medium hover:bg-critical/10">Delete my account</button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Toggle({ name, label, hint, checked, disabled }: { name: string; label: string; hint?: string; checked: boolean; disabled?: boolean }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <input type="checkbox" name={name} defaultChecked={checked} disabled={disabled} className="mt-0.5 size-4 accent-[var(--accent)]" />
      <span>
        <span className="font-medium text-ink">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}
