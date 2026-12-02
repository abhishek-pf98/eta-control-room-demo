"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { parseState } from "@/lib/models";

type State = { ok?: string; error?: string } | undefined;

/** Mark listings for outreach; the outreach worker picks up status = 'selected'. */
export async function reachOut(ids: string[]): Promise<State> {
  const u = await requireUser();
  if (!ids.length) return { error: "Select at least one listing." };
  const supabase = await supabaseServer();
  const { error } = await supabase
    .from("listings")
    .update({ status: "selected", status_note: "Queued for outreach" })
    .in("id", ids)
    .eq("user_id", u.id);
  if (error) return { error: error.message };
  await supabase.from("actions").insert(
    ids.map((id) => ({ user_id: u.id, kind: "reach_out", status: "done", summary: "Queued outreach to the broker", listing_id: id })),
  );
  revalidatePath("/app/listings");
  return { ok: `Queued ${ids.length} for outreach.` };
}

export async function skipListings(ids: string[]): Promise<State> {
  const u = await requireUser();
  const supabase = await supabaseServer();
  await supabase.from("listings").update({ status: "skipped" }).in("id", ids).eq("user_id", u.id);
  revalidatePath("/app/listings");
  return { ok: `Skipped ${ids.length}.` };
}

export async function addListing(_p: State, f: FormData): Promise<State> {
  const u = await requireUser();
  const url = String(f.get("url") ?? "").trim();
  const title = String(f.get("title") ?? "").trim();
  if (!/^https?:\/\//.test(url)) return { error: "Paste a full listing link (https://…)." };
  const location = String(f.get("location") ?? "").trim() || null;
  const supabase = await supabaseServer();
  const { error } = await supabase.from("listings").insert({
    user_id: u.id,
    source: "url",
    url,
    title: title || url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 80),
    location,
    state: parseState(location),
  });
  if (error) return { error: error.code === "23505" ? "You already added this listing." : error.message };
  revalidatePath("/app/listings");
  return { ok: "Listing added." };
}
