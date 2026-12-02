import Link from "next/link";

export const metadata = { title: "Privacy (draft)" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 space-y-4 text-ink-2 leading-relaxed">
      <Link href="/" className="text-sm text-muted hover:text-ink">← Home</Link>
      <h1 className="text-3xl font-semibold text-ink">Privacy policy (draft)</h1>
      <p><strong>Draft for early-access testing; not legal advice.</strong></p>
      <p>We store what you give us (profile, buy box, proof-of-funds PDF) and what the agent collects for you (broker emails it acts on, NDAs it signs, CIMs it saves, and the numbers extracted from them). Each account can only see its own data.</p>
      <p>If you connect Gmail, we keep an encrypted access token so the agent can read and reply to broker emails. You can disconnect at any time in Settings, or revoke access from your Google account.</p>
      <p>Email and document text is sent to an AI provider (Groq) to classify emails, write replies and extract numbers. We do not sell your data.</p>
      <p>Deleting your account removes your data and files.</p>
    </main>
  );
}
