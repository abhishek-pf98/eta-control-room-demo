import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";

const BUCKETS = new Set(["cims", "ndas", "pof"]);

/** Opens one of the signed-in user's private files via a 60-second signed link. */
export async function GET(req: NextRequest) {
  const user = await requireUser();
  const raw = req.nextUrl.searchParams.get("path") ?? "";
  const [bucket, ...rest] = raw.split("/");
  const path = rest.join("/");
  if (!BUCKETS.has(bucket) || !path.startsWith(`${user.id}/`) || path.includes("..")) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const supabase = await supabaseServer(); // RLS also enforces ownership
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60);
  if (error || !data) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
