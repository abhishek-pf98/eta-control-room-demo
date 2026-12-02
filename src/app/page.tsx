import Link from "next/link";
import { Bot, FileSignature, Inbox, LayoutDashboard, ListChecks, Send, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { startDemo } from "./actions";

const STEPS = [
  { icon: ListChecks, title: "Pick", body: "Each morning, see new listings scored against your buy box. Tick the ones you like." },
  { icon: Send, title: "Reach out", body: "One click and the agent contacts the broker with your details." },
  { icon: FileSignature, title: "NDA & proof of funds", body: "When the broker replies, the agent signs the NDA and sends proof of funds for you." },
  { icon: LayoutDashboard, title: "Decide", body: "The CIM lands in your dashboard with the key numbers, a summary and red flags." },
];

const FEATURES = [
  { icon: Sparkles, title: "Buy-box matching", body: "Every listing scored 0–100 against what you want to buy, with the reason." },
  { icon: Bot, title: "Inbox agent", body: "Reads broker emails, signs NDAs with your typed signature, and replies on your behalf." },
  { icon: Wallet, title: "Proof of funds on request", body: "Upload once. Attached automatically whenever a broker asks." },
  { icon: Inbox, title: "CIMs captured", body: "Information packets are saved privately and their numbers pulled into your pipeline." },
  { icon: LayoutDashboard, title: "One dashboard", body: "Today, outreach funnel, pipeline board, insights and side-by-side compare." },
  { icon: ShieldCheck, title: "You stay in control", body: "Master on/off switch, per-action toggles, and a log of everything the agent did." },
];


export default function Landing() {
  return (
    <main className="min-h-dvh">
      <header className="mx-auto max-w-6xl px-5 py-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-accent grid place-items-center text-accent-ink font-bold text-sm">CR</div>
          <span className="font-semibold">ETA Control Room</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/login" className="h-10 px-4 inline-flex items-center rounded-xl text-sm font-medium text-ink-2 hover:text-ink">
            Log in
          </Link>
          <Link href="/signup" className="btn-primary">Sign up free</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-5 pt-12 pb-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-2 mb-6">
          <span className="size-1.5 rounded-full bg-accent" /> Early access · free while in testing
        </div>
        <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-[1.05] max-w-3xl mx-auto">
          Stop hunting for deals. <span className="text-accent">Start choosing them.</span>
        </h1>
        <p className="mt-5 text-lg text-ink-2 max-w-2xl mx-auto">
          An AI deal agent for people buying a small business. It matches listings to your buy box, contacts brokers,
          signs NDAs, sends proof of funds and organizes every CIM, so you only spend time on deals worth buying.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn-primary h-12 px-6 text-base">Create your free account</Link>
          <form action={startDemo}>
            <button className="btn-ghost h-12 px-6 text-base">Try the demo</button>
          </form>
        </div>
        <p className="mt-3 text-xs text-muted">The demo uses made-up deals. No account needed.</p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <h2 className="eyebrow text-center mb-6">How it works</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((s, i) => (
            <div key={s.title} className="card p-5">
              <div className="flex items-center gap-3">
                <span className="size-8 rounded-lg bg-accent-soft text-accent grid place-items-center text-sm font-bold">{i + 1}</span>
                <s.icon size={18} className="text-ink-2" />
              </div>
              <div className="mt-4 font-semibold">{s.title}</div>
              <p className="mt-1 text-sm text-ink-2">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <h2 className="eyebrow text-center mb-6">What you get</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-5">
              <f.icon size={20} className="text-accent" />
              <div className="mt-3 font-semibold">{f.title}</div>
              <p className="mt-1 text-sm text-ink-2">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-20">
        <div className="card p-8 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">Your acquisition search, in one view.</h2>
          <p className="mt-2 text-ink-2">Free while in early access. Set up takes about 5 minutes.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn-primary">Sign up free</Link>
            <form action={startDemo}>
              <button className="btn-ghost">Try the demo</button>
            </form>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-muted">
          You approve what the agent may do. Your deal documents stay private to your account.{" "}
          <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/terms" className="underline">Terms</Link>
        </p>
      </section>
    </main>
  );
}
