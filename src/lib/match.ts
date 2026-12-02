// Deterministic buy-box scoring (0–100) with a plain-English reason.
// Missing numbers are neutral: they neither earn nor lose points, and the
// reason says what was undisclosed.

export interface BuyBox {
  industries: string[];
  states: string[];
  min_earnings: number | null;
  max_earnings: number | null;
  min_price: number | null;
  max_price: number | null;
  max_multiple: number | null;
  min_margin: number | null;
  exclude_keywords: string[];
}

export interface ListingLike {
  title: string;
  description?: string | null;
  industry?: string | null;
  state?: string | null;
  asking?: number | null;
  cash_flow?: number | null;
  revenue?: number | null;
}

const lc = (s: string | null | undefined) => (s ?? "").toLowerCase();

export function scoreListing(l: ListingLike, b: BuyBox): { score: number; reason: string; excluded: boolean } {
  const text = `${lc(l.title)} ${lc(l.description)} ${lc(l.industry)}`;
  const hit = b.exclude_keywords.find((k) => k && text.includes(k.toLowerCase()));
  if (hit) return { score: 0, reason: `Deal-breaker keyword: "${hit}"`, excluded: true };

  const parts: { w: number; ok: number; note: string }[] = [];

  // Industry (25)
  if (b.industries.length) {
    const ok = b.industries.some((i) => text.includes(i.toLowerCase().split(/[ &/]/)[0]));
    parts.push({ w: 25, ok: ok ? 1 : 0, note: ok ? "industry fits" : "industry outside your list" });
  }
  // Location (20)
  if (b.states.length) {
    if (!l.state) parts.push({ w: 20, ok: 0.5, note: "location undisclosed" });
    else {
      const ok = b.states.includes(l.state.toUpperCase());
      parts.push({ w: 20, ok: ok ? 1 : 0, note: ok ? `in ${l.state}` : `${l.state} not in your states` });
    }
  }
  // Earnings (25)
  if (b.min_earnings != null || b.max_earnings != null) {
    const e = l.cash_flow;
    if (e == null) parts.push({ w: 25, ok: 0.5, note: "earnings undisclosed" });
    else {
      const lo = b.min_earnings ?? 0;
      const hi = b.max_earnings ?? Infinity;
      const ok = e >= lo && e <= hi ? 1 : e >= lo * 0.8 && e <= hi * 1.2 ? 0.5 : 0;
      parts.push({ w: 25, ok, note: ok === 1 ? "earnings in range" : ok ? "earnings near range" : "earnings out of range" });
    }
  }
  // Price (10)
  if (b.min_price != null || b.max_price != null) {
    const p = l.asking;
    if (p == null) parts.push({ w: 10, ok: 0.5, note: "price undisclosed" });
    else {
      const ok = p >= (b.min_price ?? 0) && p <= (b.max_price ?? Infinity);
      parts.push({ w: 10, ok: ok ? 1 : 0, note: ok ? "price in range" : "price out of range" });
    }
  }
  // Multiple (15)
  if (b.max_multiple != null) {
    if (!l.asking || !l.cash_flow) parts.push({ w: 15, ok: 0.5, note: "multiple unknown" });
    else {
      const m = l.asking / l.cash_flow;
      const ok = m <= b.max_multiple ? 1 : m <= b.max_multiple * 1.15 ? 0.5 : 0;
      parts.push({ w: 15, ok, note: `${m.toFixed(1)}× ${ok === 1 ? "within" : "above"} your ${b.max_multiple}× cap` });
    }
  }
  // Margin (5)
  if (b.min_margin != null) {
    if (!l.cash_flow || !l.revenue) parts.push({ w: 5, ok: 0.5, note: "margin unknown" });
    else {
      const m = l.cash_flow / l.revenue;
      parts.push({ w: 5, ok: m >= b.min_margin ? 1 : 0, note: `${Math.round(m * 100)}% margin` });
    }
  }

  if (!parts.length) return { score: 50, reason: "Set up your buy box to get match scores", excluded: false };
  const total = parts.reduce((s, p) => s + p.w, 0);
  const got = parts.reduce((s, p) => s + p.w * p.ok, 0);
  const score = Math.round((got / total) * 100);
  const reason = parts
    .sort((a, b) => b.w - a.w)
    .slice(0, 3)
    .map((p) => p.note)
    .join(" · ");
  return { score, reason, excluded: false };
}
