"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { classify } from "@/lib/agent/ai";
import { handle } from "@/lib/agent/run";
import { simulatedInbox } from "@/lib/agent/inbox";
import { sampleEmail, type SampleKind } from "@/lib/agent/samples";
import type { BuyBox } from "@/lib/match";

export interface TestResult {
  error?: string;
  category?: string;
  reason?: string;
  replies?: { to: string; subject: string; body: string; files: string[] }[];
  actions?: { kind: string; status: string; summary: string; file_path: string | null }[];
}

/** Run one fake broker email through the real classifier + agent, capturing replies instead of sending them. */
export async function runTestEmail(kind: SampleKind): Promise<TestResult> {
  const user = await requireUser();
  if (!process.env.GROQ_API_KEY || !process.env.SUPABASE_SECRET_KEY) {
    return { error: "The AI isn't configured yet (Groq and Supabase secret keys)." };
  }
  try {
    const admin = supabaseAdmin();
    const [{ data: p }, { data: bb }] = await Promise.all([
      admin.from("profiles").select("*").eq("id", user.id).single(),
      admin.from("buy_boxes").select("*").eq("user_id", user.id).single(),
    ]);
    if (!p) return { error: "Profile not found." };
    const { message, files } = await sampleEmail(kind);
    const c = await classify(message);
    const { data: e } = await admin
      .from("emails")
      .insert({
        user_id: user.id,
        gmail_message_id: message.id,
        thread_id: message.threadId,
        from_addr: message.fromAddress,
        subject: `[Test] ${message.subject}`,
        snippet: message.text.slice(0, 200),
        received_at: new Date().toISOString(),
        category: c.category,
        handled: true,
      })
      .select("id")
      .single();
    const startedAt = new Date().toISOString();
    const inbox = simulatedInbox(files);
    // Test runs act as if the agent were on, but still respect the per-action switches.
    if (c.category !== "ignore") {
      await handle(admin, inbox, { user_id: user.id }, { ...p, agent_enabled: true }, (bb ?? {}) as BuyBox, message, c, e!.id);
    }
    for (const r of inbox.sent) {
      await admin.from("actions").insert({
        user_id: user.id,
        kind: "test_reply",
        status: "done",
        summary: `Test: reply that would go to ${r.to}${r.files.length ? ` with ${r.files.map((f) => f.filename).join(", ")}` : ""}`,
        detail: { subject: r.subject, body: r.body, files: r.files.map((f) => f.filename), test: true },
        email_id: e!.id,
      });
    }
    const { data: acts } = await admin
      .from("actions")
      .select("kind,status,summary,file_path")
      .eq("user_id", user.id)
      .gte("created_at", startedAt)
      .order("created_at", { ascending: true });
    revalidatePath("/app", "layout");
    return {
      category: c.category,
      reason: c.reason,
      replies: inbox.sent.map((r) => ({ to: r.to, subject: r.subject, body: r.body, files: r.files.map((f) => f.filename) })),
      actions: acts ?? [],
    };
  } catch (err) {
    return { error: String((err as Error).message).slice(0, 300) };
  }
}
