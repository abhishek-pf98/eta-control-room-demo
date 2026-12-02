import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { safeEqual } from "@/lib/crypto";
import { parseState } from "@/lib/models";
import { todayISO } from "@/lib/format";

// Work queue for the "Reach out" browser job (GitHub Actions).
// GET  -> up to 5 queued listings with the user's contact details (marks them in progress)
// POST -> results: { id, ok, note }
function authorized(req: NextRequest) {
  const secret = process.env.JOB_SECRET;
  const given = req.headers.get("x-job-secret") ?? "";
  return Boolean(secret) && safeEqual(given, secret!);
}

function message(p: Record<string, string | null>, title: string) {
  const who = [p.full_name || p.legal_name, p.title && p.company ? `${p.title}, ${p.company}` : p.company].filter(Boolean).join(", ");
  return (
    `Hello, I'm interested in "${title}". I'm ${who || "an individual buyer"}` +
    `${p.funding ? `, funded via ${p.funding}` : ""}${p.timeline ? `, looking to ${p.timeline.charAt(0).toLowerCase()}${p.timeline.slice(1)}` : ""}. ` +
    `Please send the NDA and any additional information. Thank you.`
  ).slice(0, 900);
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = supabaseAdmin();
  const { data: rows } = await admin
    .from("listings")
    .select("id,user_id,url,title")
    .eq("status", "selected")
    .not("url", "is", null)
    .order("created_at", { ascending: true })
    .limit(5);
  const jobs = [];
  for (const l of rows ?? []) {
    const { data: p } = await admin.from("profiles").select("*").eq("id", l.user_id).single();
    if (!p?.phone || !p?.contact_email || !(p.full_name || p.legal_name)) {
      await admin.from("listings").update({ status: "needs_you", status_note: "Add your name, phone and email in Settings" }).eq("id", l.id);
      continue;
    }
    await admin.from("listings").update({ status_note: "Contacting broker…" }).eq("id", l.id);
    jobs.push({
      id: l.id,
      url: l.url,
      name: p.full_name || p.legal_name,
      email: p.contact_email,
      phone: p.phone,
      message: message(p, l.title),
    });
  }
  return NextResponse.json({ jobs });
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id, ok, note } = (await req.json()) as { id: string; ok: boolean; note?: string };
  const admin = supabaseAdmin();
  const { data: l } = await admin.from("listings").select("*").eq("id", id).single();
  if (!l) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (ok) {
    await admin.from("listings").update({ status: "reached_out", status_note: note ?? "Inquiry sent" }).eq("id", id);
    await admin.from("inquiries").insert({
      user_id: l.user_id,
      listing_id: l.id,
      name: l.title,
      location: l.location,
      state: l.state ?? parseState(l.location),
      industry: l.industry,
      asking: l.asking,
      sde: l.cash_flow,
      revenue: l.revenue,
      listing_url: l.url,
      outreach_path: "Agent",
      date_inquired: todayISO(),
    });
    await admin.from("actions").insert({ user_id: l.user_id, kind: "reach_out", summary: `Contacted the broker for ${l.title}`, listing_id: id });
  } else {
    await admin.from("listings").update({ status: "needs_you", status_note: note ?? "Couldn't submit the contact form" }).eq("id", id);
    await admin.from("actions").insert({
      user_id: l.user_id,
      kind: "needs_you",
      status: "needs_you",
      summary: `Couldn't contact the broker for ${l.title} automatically${note ? ` (${note})` : ""}. Open the listing to reach out.`,
      detail: { url: l.url },
      listing_id: id,
    });
  }
  return NextResponse.json({ ok: true });
}
