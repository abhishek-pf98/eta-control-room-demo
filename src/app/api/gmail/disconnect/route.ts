import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";

export async function POST(req: NextRequest) {
  const user = await requireUser();
  const admin = supabaseAdmin();
  const { data } = await admin.from("gmail_connections").select("refresh_token_enc").eq("user_id", user.id).maybeSingle();
  if (data?.refresh_token_enc) {
    // Best effort: revoke at Google too.
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(decrypt(data.refresh_token_enc))}`, { method: "POST" });
    } catch {}
  }
  await admin.from("gmail_connections").delete().eq("user_id", user.id);
  return NextResponse.redirect(new URL("/app/settings?gmail=disconnected", req.nextUrl.origin), 303);
}
