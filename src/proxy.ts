import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { DEMO } from "@/lib/mode";

// Optimistic gate in front of everything except the login page and static
// assets. Pages and server actions re-check the session themselves (lib/session).
export async function proxy(request: NextRequest) {
  const ok = DEMO || (await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value));
  let res: NextResponse;
  if (ok) {
    res = NextResponse.next();
  } else if (request.nextUrl.pathname.startsWith("/api/")) {
    res = NextResponse.json({ error: "unauthorized" }, { status: 401 });
  } else {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    res = NextResponse.redirect(url);
  }
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return res;
}

export const config = {
  matcher: [
    "/((?!login|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|robots.txt).*)",
  ],
};
