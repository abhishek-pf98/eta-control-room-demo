import "server-only";
import Groq from "groq-sdk";

export const MODEL_SMART = "openai/gpt-oss-120b";
export const MODEL_FAST = "openai/gpt-oss-20b";

let client: Groq | null = null;
function groq(): Groq {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is not set");
  client ??= new Groq({ apiKey });
  return client;
}

/** Ask for a JSON object back. Free-tier limits are ~8K tokens/min, so keep inputs short. */
export async function askJson<T>(opts: { model?: string; system: string; user: string; maxTokens?: number }): Promise<T> {
  const res = await groq().chat.completions.create({
    model: opts.model ?? MODEL_FAST,
    temperature: 0.2,
    max_completion_tokens: opts.maxTokens ?? 1200,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  });
  const text = res.choices[0]?.message?.content ?? "{}";
  return JSON.parse(text) as T;
}

export async function askText(opts: { model?: string; system: string; user: string; maxTokens?: number }): Promise<string> {
  const res = await groq().chat.completions.create({
    model: opts.model ?? MODEL_SMART,
    temperature: 0.4,
    max_completion_tokens: opts.maxTokens ?? 800,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: opts.user },
    ],
  });
  return (res.choices[0]?.message?.content ?? "").trim();
}

/** Trim text to roughly `tokens` tokens (≈4 chars each). */
export function clip(text: string, tokens: number): string {
  const max = tokens * 4;
  return text.length > max ? text.slice(0, max) + "\n…[truncated]" : text;
}
