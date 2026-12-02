import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/session";
import { exchangeCode, profile } from "@/lib/gmail";
import { encrypt, safeEqual, sign } from "@/lib/crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(req: NextRequest) {
  const user = await requireUser();
  const back = (q: string) => NextResponse.redirect(new URL(`/app/settings?gmail=${q}`, req.nextUrl.origin));
  const state = req.nextUrl.searchParams.get("state") ?? "";
  const code = req.nextUrl.searchParams.get("code");
  const cookie = req.cookies.get("cr_gmail_state")?.value ?? "";
  const [uid, nonce, mac] = state.split(".");
  if (!code || !state || !safeEqual(state, cookie) || uid !== user.id || !safeEqual(mac ?? "", sign(`${uid}.${nonce}`))) {
    return back("error");
  }
  try {
    const tokens = await exchangeCode(code, `${req.nextUrl.origin}/api/gmail/callback`);
    if (!tokens.refresh_token) return back("no-refresh");
    const p = await profile(tokens.access_token);
    const { error } = await supabaseAdmin()
      .from("gmail_connections")
      .upsert({
        user_id: user.id,
        google_email: p.emailAddress,
        refresh_token_enc: encrypt(tokens.refresh_token),
        history_id: p.historyId,
        status: "active",
        status_detail: null,
        last_checked_at: null,
      });
    if (error) return back("error");
    const res = back("connected");
    res.cookies.delete("cr_gmail_state");
    return res;
  } catch {
    return back("error");
  }
}
