"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";
import { DEMO_COOKIE, requireViewer } from "@/lib/session";

type FormState = { error?: string; info?: string } | undefined;

function clean(v: FormDataEntryValue | null) {
  return String(v ?? "").trim();
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "Sign-ups aren't open yet. Try the demo for now." };
  const email = clean(form.get("email")).toLowerCase();
  const password = String(form.get("password") ?? "");
  const fullName = clean(form.get("full_name"));
  if (!email || !password) return { error: "Email and password are required." };
  if (password.length < 10) return { error: "Use at least 10 characters for your password." };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) return { error: error.message };
  (await cookies()).delete(DEMO_COOKIE);
  if (!data.session) return { info: "Check your email to confirm your account, then log in." };
  redirect("/app/settings?welcome=1");
}

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  if (!supabaseConfigured) return { error: "Logins aren't open yet. Try the demo for now." };
  const email = clean(form.get("email")).toLowerCase();
  const password = String(form.get("password") ?? "");
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Wrong email or password." };
  (await cookies()).delete(DEMO_COOKIE);
  redirect("/app");
}

export async function signOut(): Promise<void> {
  const store = await cookies();
  store.delete(DEMO_COOKIE);
  if (supabaseConfigured) {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/");
}

export async function startDemo(): Promise<void> {
  (await cookies()).set(DEMO_COOKIE, "1", { path: "/", maxAge: 60 * 60 * 24 * 7, sameSite: "lax", httpOnly: true });
  redirect("/app");
}

export async function refreshData(): Promise<void> {
  await requireViewer();
  revalidatePath("/app", "layout");
}
