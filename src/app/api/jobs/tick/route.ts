import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { runForUser, type Connection } from "@/lib/agent/run";
import { safeEqual } from "@/lib/crypto";

export const maxDuration = 300;

function authorized(req: NextRequest) {
  const secret = process.env.JOB_SECRET;
  if (!secret) return false;
  const given = req.headers.get("x-job-secret") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return safeEqual(given, secret);
}

/** Called every ~10 minutes by an external scheduler (cron-job.org). Processes every connected inbox. */
async function tick(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const started = Date.now();
  const admin = supabaseAdmin();
  const { data: conns, error } = await admin
    .from("gmail_connections")
    .select("user_id,google_email,refresh_token_enc")
    .eq("status", "active")
    .order("last_checked_at", { ascending: true, nullsFirst: true });
  if (error) return NextResponse.json({ error: "db" }, { status: 500 });
  let users = 0;
  let emails = 0;
  for (const c of (conns ?? []) as Connection[]) {
    if (Date.now() - started > 240_000) break; // leave headroom under the 300s limit
    emails += await runForUser(admin, c);
    users++;
  }
  return NextResponse.json({ ok: true, users, emails, ms: Date.now() - started });
}

export const POST = tick;
export const GET = tick;
