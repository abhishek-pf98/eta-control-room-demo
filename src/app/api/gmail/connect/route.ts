import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { requireUser } from "@/lib/session";
import { authUrl } from "@/lib/gmail";
import { sign } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  const user = await requireUser();
  const nonce = randomBytes(12).toString("base64url");
  const payload = `${user.id}.${nonce}`;
  const state = `${payload}.${sign(payload)}`;
  const redirectUri = `${req.nextUrl.origin}/api/gmail/callback`;
  const res = NextResponse.redirect(authUrl(redirectUri, state));
  res.cookies.set("cr_gmail_state", state, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
