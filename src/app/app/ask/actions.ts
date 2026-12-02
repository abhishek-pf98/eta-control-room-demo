"use server";

import { requireViewer } from "@/lib/session";
import { getSnapshot } from "@/lib/data";
import { headlineEarnings } from "@/lib/models";
import { askText, MODEL_SMART } from "@/lib/groq";

export interface Answer {
  error?: string;
  text?: string;
  rows?: number;
  total?: number;
}

const k = (n: number | null | undefined) => (n == null ? "" : n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : `${Math.round(n / 1e3)}K`);

/** Answer a question about the viewer's own deals. Free-tier token limits cap the table at ~120 deals. */
export async function askPipeline(question: string): Promise<Answer> {
  const viewer = await requireViewer();
  const q = question.trim().slice(0, 400);
  if (!q) return { error: "Type a question first." };
  if (!process.env.GROQ_API_KEY) return { error: "The AI isn't configured yet." };
  const snap = await getSnapshot(viewer);
  const deals = [...snap.deals].sort((a, b) => (b.dateReceived ?? "").localeCompare(a.dateReceived ?? ""));
  const rows = deals.slice(0, 120);
  const table = [
    "id|name|status|industry|location|asking|earnings|type|multiple|margin|received|match|red_flags",
    ...rows.map((d) => {
      const e = headlineEarnings(d);
      return [
        d.id.slice(0, 8),
        d.name.slice(0, 50),
        d.status,
        d.industry ?? "",
        d.location ?? "",
        k(d.asking),
        k(e.value),
        d.earningsType ?? "",
        d.multiple ? d.multiple.toFixed(1) + "x" : "",
        d.margin ? Math.round(d.margin * 100) + "%" : "",
        d.dateReceived ?? "",
        d.buyBoxScore ?? "",
        d.aiRedFlags?.length ?? "",
      ].join("|");
    }),
  ].join("\n");
  try {
    const text = await askText({
      model: MODEL_SMART,
      maxTokens: 700,
      system:
        "You answer questions about the user's business-acquisition deal pipeline using ONLY the table provided " +
        "(one row per CIM received; blank = undisclosed). Be concise: a one-line answer, then up to 8 matching deals as '- Name (location): key numbers'. " +
        "Never invent deals or numbers. If the table can't answer it, say what's missing. Money is in USD (K = thousands, M = millions).",
      user: `TABLE (${rows.length} of ${deals.length} deals, newest first)\n${table}\n\nQUESTION: ${q}`,
    });
    return { text, rows: rows.length, total: deals.length };
  } catch (err) {
    const msg = String((err as Error).message);
    return { error: /429|rate/i.test(msg) ? "The free AI tier is busy. Try again in a minute." : "Couldn't get an answer right now." };
  }
}
