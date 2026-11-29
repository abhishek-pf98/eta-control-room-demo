import { STATUS_GROUP, headlineEarnings, type Deal, type Inquiry, type Snapshot } from "./models";
import { addDays, daysBetween, todayISO, weekStart } from "./format";

export const CIM_OVERDUE_DAYS = 7;

export function inRange(iso: string | null, from: string, to: string): boolean {
  return !!iso && iso >= from && iso <= to;
}

export function weekWindows(today = todayISO()) {
  const thisStart = weekStart(today);
  const lastStart = addDays(thisStart, -7);
  return { thisStart, thisEnd: today, lastStart, lastEnd: addDays(thisStart, -1) };
}

export function activeDeals(deals: Deal[]) {
  return deals.filter((d) => STATUS_GROUP[d.status] !== "closed");
}

export type WaitingItem = { inquiry: Inquiry; days: number; kind: "sign-nda" | "cim-overdue" };

/** NDAs waiting to be signed, and signed NDAs with no CIM after N days. Oldest first. */
export function waitingOn(inquiries: Inquiry[], today = todayISO()) {
  const signNda: WaitingItem[] = inquiries
    .filter((i) => i.stage === "NDA received")
    .map((i) => ({ inquiry: i, days: i.dateInquired ? daysBetween(i.dateInquired, today) : 0, kind: "sign-nda" as const }))
    .sort((a, b) => b.days - a.days);
  const cimOverdue: WaitingItem[] = inquiries
    .filter((i) => i.stage === "NDA signed")
    .map((i) => {
      const since = i.dateNdaSigned ?? i.dateInquired;
      return { inquiry: i, days: since ? daysBetween(since, today) : 0, kind: "cim-overdue" as const };
    })
    .sort((a, b) => b.days - a.days);
  return {
    signNda,
    cimOverdue,
    cimOverdueCount: cimOverdue.filter((w) => w.days >= CIM_OVERDUE_DAYS).length,
  };
}

/** Day -> count map for a date accessor. */
export function countByDay<T>(rows: T[], get: (r: T) => string | null): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) {
    const d = get(r);
    if (d) m.set(d, (m.get(d) ?? 0) + 1);
  }
  return m;
}

/** Last `n` weeks (Mon starts), oldest first, with counts per accessor. */
export function weeklySeries<T>(rows: T[], get: (r: T) => string | null, n: number, today = todayISO()) {
  const end = weekStart(today);
  const weeks = Array.from({ length: n }, (_, i) => addDays(end, -7 * (n - 1 - i)));
  const counts = new Map(weeks.map((w) => [w, 0]));
  for (const r of rows) {
    const d = get(r);
    if (!d) continue;
    const w = weekStart(d);
    if (counts.has(w)) counts.set(w, counts.get(w)! + 1);
  }
  return weeks.map((w) => ({ week: w, count: counts.get(w)! }));
}

export function upcomingDeadlines(deals: Deal[], today = todayISO()) {
  return deals
    .filter((d) => d.nextDeadline && d.nextDeadline >= today)
    .sort((a, b) => a.nextDeadline!.localeCompare(b.nextDeadline!));
}

export function recentlyEdited(deals: Deal[], n = 6) {
  return [...deals].sort((a, b) => b.lastEdited.localeCompare(a.lastEdited)).slice(0, n);
}

/** Map pipeline deal id -> the inquiry that led to it (if any). */
export function inquiryByDeal(inquiries: Inquiry[]): Map<string, Inquiry> {
  const m = new Map<string, Inquiry>();
  for (const i of inquiries) for (const id of i.pipelineDealIds) m.set(id, i);
  return m;
}

/** Days from inquiry to CIM, dropping negatives (known data quirk). */
export function timeToCim(inquiries: Inquiry[]): number[] {
  return inquiries
    .filter((i) => i.dateInquired && i.dateCimReceived)
    .map((i) => daysBetween(i.dateInquired!, i.dateCimReceived!))
    .filter((d) => d >= 0);
}

const REACHED: Record<string, number> = {
  "Inquiry sent": 0,
  "No response": 0,
  "NDA received": 1,
  "NDA signed": 2,
  "CIM received": 3,
  "Moved to pipeline": 3,
  Passed: 1,
};
export function reachedLevel(i: Inquiry) {
  return REACHED[i.stage] ?? 0;
}

export function byOutreachPath(inquiries: Inquiry[]) {
  const groups = new Map<string, { path: string; sent: number; nda: number; cim: number }>();
  for (const i of inquiries) {
    const path = i.outreachPath ?? "Unlabeled";
    const g = groups.get(path) ?? { path, sent: 0, nda: 0, cim: 0 };
    g.sent++;
    const lvl = reachedLevel(i);
    if (lvl >= 1) g.nda++;
    if (lvl >= 3) g.cim++;
    groups.set(path, g);
  }
  return [...groups.values()].sort((a, b) => b.sent - a.sent);
}

export function dealMetricPool(deals: Deal[]) {
  return {
    multiples: deals.map((d) => d.multiple).filter((v): v is number => v != null && v > 0 && v < 30),
    earnings: deals.map((d) => headlineEarnings(d).value).filter((v): v is number => v != null && v > 0),
    asking: deals.map((d) => d.asking).filter((v): v is number => v != null && v > 0),
    margins: deals.map((d) => d.margin).filter((v): v is number => v != null && v > -1 && v < 1),
  };
}

export function snapshotCounts(s: Snapshot) {
  return { deals: s.deals.length, inquiries: s.inquiries.length };
}
