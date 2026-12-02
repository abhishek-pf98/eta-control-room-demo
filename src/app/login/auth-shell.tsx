import Link from "next/link";
import { startDemo } from "../actions";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh grid place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="flex items-center gap-3 mb-6">
          <div className="size-10 rounded-xl bg-accent grid place-items-center text-accent-ink font-bold">CR</div>
          <div className="font-semibold text-lg">ETA Control Room</div>
        </Link>
        <div className="card p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted mt-1 mb-6">{subtitle}</p>
          {children}
        </div>
        <form action={startDemo} className="mt-4 text-center">
          <button className="text-sm text-ink-2 hover:text-ink underline underline-offset-4">
            Just looking? Try the demo with made-up data
          </button>
        </form>
      </div>
    </main>
  );
}
