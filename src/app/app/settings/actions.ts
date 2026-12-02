"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";

type State = { ok?: string; error?: string } | undefined;
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;
const n = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").replace(/[$,\s]/g, "");
  if (!v) return null;
  const x = Number(v.replace(/k$/i, "e3").replace(/m$/i, "e6"));
  return Number.isFinite(x) ? x : null;
};
const list = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

export async function saveProfile(_p: State, f: FormData): Promise<State> {
  const u = await requireUser();
  const supabase = await supabaseServer();
  const legal = s(f, "legal_name");
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: s(f, "full_name"),
      legal_name: legal,
      title: s(f, "title"),
      company: s(f, "company"),
      address: s(f, "address"),
      phone: s(f, "phone"),
      contact_email: s(f, "contact_email"),
      buyer_bio: s(f, "buyer_bio"),
      funding: s(f, "funding"),
      timeline: s(f, "timeline"),
      onboarded: Boolean(legal),
      updated_at: new Date().toISOString(),
    })
    .eq("id", u.id);
  if (error) return { error: error.message };
  revalidatePath("/app/settings");
  return { ok: "Profile saved." };
}

export async function saveBuyBox(_p: State, f: FormData): Promise<State> {
  const u = await requireUser();
  const supabase = await supabaseServer();
  const margin = n(f, "min_margin");
  const { error } = await supabase
    .from("buy_boxes")
    .update({
      industries: list(f, "industries"),
      states: list(f, "states").map((x) => x.toUpperCase().slice(0, 2)),
      min_earnings: n(f, "min_earnings"),
      max_earnings: n(f, "max_earnings"),
      min_price: n(f, "min_price"),
      max_price: n(f, "max_price"),
      max_multiple: n(f, "max_multiple"),
      min_margin: margin == null ? null : margin > 1 ? margin / 100 : margin,
      exclude_keywords: list(f, "exclude_keywords"),
      notes: s(f, "notes"),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", u.id);
  if (error) return { error: error.message };
  revalidatePath("/app/settings");
  return { ok: "Buy box saved." };
}

export async function uploadProofOfFunds(_p: State, f: FormData): Promise<State> {
  const u = await requireUser();
  const file = f.get("pof");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a PDF first." };
  if (file.type !== "application/pdf") return { error: "Proof of funds must be a PDF." };
  if (file.size > 20 * 1024 * 1024) return { error: "Keep it under 20 MB so it can be emailed." };
  const supabase = await supabaseServer();
  const path = `${u.id}/proof-of-funds.pdf`;
  const up = await supabase.storage.from("pof").upload(path, file, { upsert: true, contentType: "application/pdf" });
  if (up.error) return { error: up.error.message };
  await supabase.from("profiles").update({ pof_path: path }).eq("id", u.id);
  revalidatePath("/app/settings");
  return { ok: `Uploaded ${file.name}.` };
}

export async function saveAgentSwitches(f: FormData): Promise<void> {
  const u = await requireUser();
  const supabase = await supabaseServer();
  await supabase
    .from("profiles")
    .update({
      agent_enabled: f.get("agent_enabled") === "on",
      auto_nda: f.get("auto_nda") === "on",
      auto_pof: f.get("auto_pof") === "on",
      auto_reply: f.get("auto_reply") === "on",
    })
    .eq("id", u.id);
  revalidatePath("/app", "layout");
}

export async function deleteAccount(f: FormData): Promise<void> {
  const u = await requireUser();
  if (String(f.get("confirm") ?? "") !== "DELETE") redirect("/app/settings?delete=confirm");
  const admin = supabaseAdmin();
  for (const bucket of ["pof", "cims", "ndas"]) {
    const { data } = await admin.storage.from(bucket).list(u.id, { limit: 1000 });
    if (data?.length) await admin.storage.from(bucket).remove(data.map((o) => `${u.id}/${o.name}`));
  }
  await admin.auth.admin.deleteUser(u.id); // cascades every table row
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
