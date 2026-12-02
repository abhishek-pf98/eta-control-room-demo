"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn, signUp } from "../actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState(mode === "login" ? signIn : signUp, undefined);
  return (
    <form action={action} className="space-y-4">
      {mode === "signup" && (
        <Field label="Your name" name="full_name" type="text" autoComplete="name" />
      )}
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        required
        hint={mode === "signup" ? "At least 10 characters." : undefined}
      />
      {state?.error && <p className="text-sm text-critical">{state.error}</p>}
      {state?.info && <p className="text-sm text-good">{state.info}</p>}
      <button disabled={pending} className="w-full rounded-xl bg-accent text-accent-ink font-semibold py-3 disabled:opacity-60">
        {pending ? "One moment…" : mode === "login" ? "Log in" : "Create account"}
      </button>
      <p className="text-sm text-muted text-center">
        {mode === "login" ? (
          <>New here? <Link href="/signup" className="text-ink underline">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href="/login" className="text-ink underline">Log in</Link></>
        )}
      </p>
    </form>
  );
}

function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="eyebrow">{label}</span>
      <input
        {...input}
        className="mt-2 w-full rounded-xl bg-surface-2 border border-line px-4 py-3 text-base outline-none focus:border-accent"
      />
      {hint && <span className="text-xs text-muted mt-1 block">{hint}</span>}
    </label>
  );
}
