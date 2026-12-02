import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import { supabaseConfigured } from "./supabase/env";

export const DEMO_COOKIE = "cr_demo";

export type Viewer = { kind: "demo" } | { kind: "user"; id: string; email: string };

/** Who is looking: a signed-in user, or a visitor on the demo account. Null if neither. */
export async function getViewer(): Promise<Viewer | null> {
  await connection(); // always request-time; nothing behind the gate is prerendered
  const store = await cookies();
  if (store.get(DEMO_COOKIE)?.value === "1") return { kind: "demo" };
  if (!supabaseConfigured) return null;
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return { kind: "user", id: data.user.id, email: data.user.email ?? "" };
}

/** Gate for every app page and server action. */
export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}

/** Gate for things only a real (non-demo) account can do. */
export async function requireUser(): Promise<Extract<Viewer, { kind: "user" }>> {
  const v = await requireViewer();
  if (v.kind !== "user") redirect("/signup?from=demo");
  return v;
}
