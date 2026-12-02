import Link from "next/link";

export const metadata = { title: "Terms (draft)" };

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 space-y-4 text-ink-2 leading-relaxed">
      <Link href="/" className="text-sm text-muted hover:text-ink">← Home</Link>
      <h1 className="text-3xl font-semibold text-ink">Terms of use (draft)</h1>
      <p><strong>Draft for early-access testing; not legal advice.</strong></p>
      <p>The service is provided as-is during testing. When you turn the agent on, you authorize it to contact brokers, sign NDAs with your typed signature, send your proof of funds and reply to broker emails on your behalf, within the switches you set. You are responsible for the agreements signed and messages sent from your account.</p>
      <p>Use the service in line with the terms of the websites and brokers you deal with.</p>
    </main>
  );
}
