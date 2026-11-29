"use client";

import { useActionState } from "react";
import { login } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="eyebrow">Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          className="mt-2 w-full rounded-xl bg-surface-2 border border-line px-4 py-3 text-base outline-none focus:border-accent"
        />
      </label>
      {state?.error && <p className="text-sm text-critical">{state.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-xl bg-accent text-accent-ink font-semibold py-3 disabled:opacity-60"
      >
        {pending ? "Checking…" : "Enter"}
      </button>
    </form>
  );
}
