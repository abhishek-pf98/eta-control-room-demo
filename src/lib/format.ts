// Formatting helpers. Missing numbers are "Undisclosed", never an error.

export const UNDISCLOSED = "Undisclosed";
export const APP_TZ = "America/New_York";

export function money(n: number | null | undefined, opts: { undisclosed?: string } = {}): string {
  if (n == null || !Number.isFinite(n)) return opts.undisclosed ?? UNDISCLOSED;
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${trim(abs / 1_000_000, abs >= 10_000_000 ? 1 : 2)}M`;
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000, abs >= 100_000 ? 0 : 1)}K`;
  return `${sign}$${Math.round(abs)}`;
}

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.0+$|(\.\d*[1-9])0+$/, "$1");
}

export function multipleStr(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${n.toFixed(2)}×`;
}

export function pct(n: number | null | undefined, digits = 0): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

/** Today's date (YYYY-MM-DD) in the app timezone. */
export function todayISO(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TZ }).format(now);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromISO: string, toISO: string): number {
  const a = Date.parse(fromISO.slice(0, 10) + "T12:00:00Z");
  const b = Date.parse(toISO.slice(0, 10) + "T12:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function relDays(n: number): string {
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n}d` : `${-n}d ago`;
}

/** "just now" / "12 min ago" / "3 h ago" for an ISO timestamp (request-time only). */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  return mins < 1 ? "just now" : mins < 60 ? `${mins} min ago` : `${Math.round(mins / 60)} h ago`;
}

/** Monday of the week containing iso (YYYY-MM-DD). */
export function weekStart(iso: string): string {
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z");
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

/** Percentile rank (0..1) of value within values: share of values strictly below. */
export function percentileRank(value: number, values: number[]): number {
  if (!values.length) return 0;
  const below = values.filter((v) => v < value).length;
  return below / values.length;
}
