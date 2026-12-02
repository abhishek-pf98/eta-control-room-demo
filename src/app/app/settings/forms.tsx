"use client";

import { useActionState, useState } from "react";
import { saveBuyBox, saveProfile, uploadProofOfFunds } from "./actions";

type Result = { ok?: string; error?: string } | undefined;

export function Field({
  label,
  name,
  defaultValue,
  placeholder,
  hint,
  textarea,
  type = "text",
  disabled,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  hint?: string;
  textarea?: boolean;
  type?: string;
  disabled?: boolean;
}) {
  const cls =
    "mt-1.5 w-full rounded-xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm outline-none focus:border-accent disabled:opacity-60";
  return (
    <label className="block">
      <span className="text-xs font-medium text-ink-2">{label}</span>
      {textarea ? (
        <textarea name={name} defaultValue={defaultValue ?? ""} placeholder={placeholder} rows={3} className={cls} disabled={disabled} />
      ) : (
        <input name={name} type={type} defaultValue={defaultValue ?? ""} placeholder={placeholder} className={cls} disabled={disabled} />
      )}
      {hint && <span className="mt-1 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

function Status({ state, pending }: { state: Result; pending: boolean }) {
  if (pending) return <span className="text-sm text-muted">Saving…</span>;
  if (state?.error) return <span className="text-sm text-critical">{state.error}</span>;
  if (state?.ok) return <span className="text-sm text-good">{state.ok}</span>;
  return null;
}

export type ProfileValues = Record<string, string | null>;

export function ProfileForm({ p, disabled, signatureFont }: { p: ProfileValues; disabled: boolean; signatureFont: string }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  const [legal, setLegal] = useState(p.legal_name ?? "");
  return (
    <form action={action} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Your name" name="full_name" defaultValue={p.full_name} disabled={disabled} />
        <label className="block">
          <span className="text-xs font-medium text-ink-2">Legal name (signed on NDAs)</span>
          <input
            name="legal_name"
            value={legal}
            onChange={(e) => setLegal(e.target.value)}
            disabled={disabled}
            className="mt-1.5 w-full rounded-xl bg-surface-2 border border-line px-3.5 py-2.5 text-sm outline-none focus:border-accent disabled:opacity-60"
          />
        </label>
        <Field label="Title" name="title" defaultValue={p.title} placeholder="Principal" disabled={disabled} />
        <Field label="Company / buying entity" name="company" defaultValue={p.company} placeholder="Optional" disabled={disabled} />
        <Field label="Phone" name="phone" defaultValue={p.phone} disabled={disabled} />
        <Field label="Email brokers should use" name="contact_email" defaultValue={p.contact_email} disabled={disabled} />
      </div>
      <Field label="Mailing address" name="address" defaultValue={p.address} disabled={disabled} />
      <div className="rounded-xl border border-dashed border-line-strong p-4">
        <div className="text-[11px] text-muted mb-1">Signature preview (typed, used on every NDA)</div>
        <div className="text-4xl text-ink min-h-12" style={{ fontFamily: signatureFont }}>
          {legal || "Your legal name"}
        </div>
      </div>
      <Field
        label="Short buyer bio (the AI uses this in replies)"
        name="buyer_bio"
        textarea
        defaultValue={p.buyer_bio}
        placeholder="e.g. Operator looking to buy and run one business long-term."
        disabled={disabled}
      />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Funding" name="funding" defaultValue={p.funding} placeholder="e.g. SBA 7(a) + personal equity" disabled={disabled} />
        <Field label="Timeline" name="timeline" defaultValue={p.timeline} placeholder="e.g. Close within 6 months" disabled={disabled} />
      </div>
      <div className="flex items-center gap-3">
        <button disabled={disabled || pending} className="btn-primary disabled:opacity-50">
          Save profile
        </button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}

export function BuyBoxForm({ b, disabled }: { b: Record<string, unknown>; disabled: boolean }) {
  const [state, action, pending] = useActionState(saveBuyBox, undefined);
  const arr = (k: string) => ((b[k] as string[] | null) ?? []).join(", ");
  const val = (k: string) => (b[k] == null ? "" : String(b[k]));
  return (
    <form action={action} className="space-y-4">
      <Field
        label="Industries"
        name="industries"
        defaultValue={arr("industries")}
        placeholder="Home services, Manufacturing, B2B services"
        hint="Comma-separated. Leave empty for any."
        disabled={disabled}
      />
      <Field
        label="States"
        name="states"
        defaultValue={arr("states")}
        placeholder="TX, FL, NC"
        hint="2-letter codes. Leave empty for anywhere in the US."
        disabled={disabled}
      />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Field label="Min earnings (SDE/EBITDA)" name="min_earnings" defaultValue={val("min_earnings")} placeholder="500K" disabled={disabled} />
        <Field label="Max earnings" name="max_earnings" defaultValue={val("max_earnings")} placeholder="3M" disabled={disabled} />
        <Field label="Min asking price" name="min_price" defaultValue={val("min_price")} disabled={disabled} />
        <Field label="Max asking price" name="max_price" defaultValue={val("max_price")} placeholder="10M" disabled={disabled} />
        <Field label="Max multiple" name="max_multiple" defaultValue={val("max_multiple")} placeholder="4.5" disabled={disabled} />
        <Field
          label="Min margin %"
          name="min_margin"
          defaultValue={b.min_margin == null ? "" : String(Math.round(Number(b.min_margin) * 100))}
          placeholder="15"
          disabled={disabled}
        />
      </div>
      <Field
        label="Deal-breaker keywords"
        name="exclude_keywords"
        defaultValue={arr("exclude_keywords")}
        placeholder="franchise, liquor, gas station"
        disabled={disabled}
      />
      <Field
        label="Anything else the AI should know"
        name="notes"
        textarea
        defaultValue={val("notes")}
        placeholder="e.g. Prefer recurring revenue; owner willing to stay 6–12 months."
        disabled={disabled}
      />
      <div className="flex items-center gap-3">
        <button disabled={disabled || pending} className="btn-primary disabled:opacity-50">
          Save buy box
        </button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}

export function ProofOfFundsForm({ current, disabled }: { current: string | null; disabled: boolean }) {
  const [state, action, pending] = useActionState(uploadProofOfFunds, undefined);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-ink-2">
        {current
          ? "A proof-of-funds PDF is on file. Upload a new one to replace it."
          : "No proof of funds yet. Upload it once; the agent attaches it whenever a broker asks."}
      </p>
      <input
        type="file"
        name="pof"
        accept="application/pdf"
        disabled={disabled}
        className="block text-sm text-ink-2 file:mr-3 file:rounded-lg file:border-0 file:bg-surface-3 file:px-3 file:py-2 file:text-ink"
      />
      <div className="flex items-center gap-3">
        <button disabled={disabled || pending} className="btn-ghost disabled:opacity-50">
          Upload PDF
        </button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}
