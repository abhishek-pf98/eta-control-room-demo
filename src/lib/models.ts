// Shared, serializable data model for the whole app (server + client).

export const DEAL_STATUSES = [
  "New",
  "Reviewing",
  "Revisit later",
  "IOI/LOI requested",
  "IOI submitted",
  "LOI submitted",
  "Under LOI",
  "Passed after bid",
  "Passed",
  "Dead",
] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

/** Three chart groups. Charts that compare statuses use these, not 10 hues. */
export type StatusGroup = "active" | "bidding" | "closed";
export const STATUS_GROUP: Record<DealStatus, StatusGroup> = {
  New: "active",
  Reviewing: "active",
  "Revisit later": "active",
  "IOI/LOI requested": "bidding",
  "IOI submitted": "bidding",
  "LOI submitted": "bidding",
  "Under LOI": "bidding",
  "Passed after bid": "closed",
  Passed: "closed",
  Dead: "closed",
};
export const GROUP_LABEL: Record<StatusGroup, string> = {
  active: "Active",
  bidding: "Bidding / LOI",
  closed: "Passed / dead",
};

export const OUTREACH_STAGES = [
  "Inquiry sent",
  "NDA received",
  "NDA signed",
  "CIM received",
  "Moved to pipeline",
  "No response",
  "Passed",
] as const;
export type OutreachStage = (typeof OUTREACH_STAGES)[number];

export type EarningsType = "SDE" | "Adj EBITDA" | "EBITDA" | "Cash Flow" | "NOI" | "Op Profit" | string;

export interface Deal {
  id: string;
  notionUrl: string;
  name: string;
  location: string | null;
  state: string | null; // 2-letter, parsed from Location
  region: string | null;
  industry: string | null;
  status: DealStatus;
  asking: number | null;
  earnings2025: number | null;
  earnings2024: number | null;
  ttmEarnings: number | null;
  earningsType: EarningsType | null;
  revenue2025: number | null;
  multiple: number | null; // Notion formula
  margin: number | null; // Notion formula, as a fraction (0.23 = 23%)
  realEstate: string | null;
  dateReceived: string | null; // YYYY-MM-DD
  nextDeadline: string | null;
  deadlineNote: string | null;
  notes: string | null;
  description: string | null;
  driveUrl: string | null;
  broker: string | null;
  brokerFirm: string | null;
  brokerPhone: string | null;
  brokerEmail: string | null;
  lastEdited: string; // ISO datetime
  // Agent / AI fields (multi-user app; absent in demo data)
  cimPath?: string | null;
  cimLink?: string | null;
  aiSummary?: string | null;
  aiRedFlags?: RedFlag[] | null;
  buyBoxScore?: number | null;
  buyBoxReason?: string | null;
}

export interface RedFlag {
  flag: string;
  detail: string;
  severity: "low" | "medium" | "high";
}

export interface Inquiry {
  id: string;
  notionUrl: string;
  name: string;
  location: string | null;
  state: string | null;
  region: string | null;
  industry: string | null;
  stage: OutreachStage;
  asking: number | null;
  revenue: number | null;
  sde: number | null;
  ebitda: number | null;
  earningsType: EarningsType | null;
  multiple: number | null;
  dateInquired: string | null;
  dateNdaSigned: string | null;
  dateCimReceived: string | null;
  listingUrl: string | null;
  broker: string | null;
  brokerFirm: string | null;
  brokerEmail: string | null;
  brokerPhone: string | null;
  outreachPath: string | null;
  reasonForSelling: string | null;
  franchise: boolean;
  homeBased: boolean;
  pipelineDealIds: string[];
  lastEdited: string;
}

export interface Snapshot {
  deals: Deal[];
  inquiries: Inquiry[];
  fetchedAt: string; // ISO
  source: "db" | "demo";
}

/** Headline earnings: FY2025, else TTM, else FY2024 — always labeled. */
export function headlineEarnings(d: Pick<Deal, "earnings2025" | "ttmEarnings" | "earnings2024">): {
  value: number | null;
  period: "FY25" | "TTM" | "FY24" | null;
} {
  if (d.earnings2025 != null) return { value: d.earnings2025, period: "FY25" };
  if (d.ttmEarnings != null) return { value: d.ttmEarnings, period: "TTM" };
  if (d.earnings2024 != null) return { value: d.earnings2024, period: "FY24" };
  return { value: null, period: null };
}

export const ACTIVE_STATUSES: DealStatus[] = DEAL_STATUSES.filter((s) => STATUS_GROUP[s] !== "closed");

export const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
  DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
  NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
// Longest names first so "West Virginia" wins over "Virginia".
const NAME_ENTRIES = Object.entries(STATE_NAMES).sort((a, b) => b[1].length - a[1].length);

/**
 * Best-effort US state from free-text Location: "City, ST" first, then a
 * standalone state code ("Central PA"), then a full state name ("based in Virginia").
 */
export function parseState(location: string | null): string | null {
  if (!location) return null;
  const comma = location.match(/,\s*([A-Z]{2})\b/);
  if (comma && STATE_NAMES[comma[1]]) return comma[1];
  for (const m of location.matchAll(/\b([A-Z]{2})\b/g)) if (STATE_NAMES[m[1]]) return m[1];
  const lower = location.toLowerCase();
  for (const [abbr, name] of NAME_ENTRIES) {
    if (new RegExp(`\\b${name.toLowerCase()}\\b`).test(lower)) {
      // "Washington" alone is ambiguous with DC; accept it only without "DC"/"D.C.".
      if (abbr === "WA" && /\bd\.?c\.?\b/.test(lower)) return "DC";
      return abbr;
    }
  }
  return null;
}
