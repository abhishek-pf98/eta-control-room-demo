import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "./auth";
import { DEMO } from "./mode";

/** Data Access Layer gate: every page and server action calls this before touching data. */
export async function requireSession(): Promise<void> {
  await connection(); // always request-time: never prerender anything behind the gate
  if (DEMO) return; // public demo: synthetic data only, no login
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await verifySessionToken(token))) redirect("/login");
}
