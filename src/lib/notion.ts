import "server-only";
import { Client } from "@notionhq/client";
import {
  DEAL_STATUSES,
  OUTREACH_STAGES,
  parseState,
  type Deal,
  type DealStatus,
  type Inquiry,
  type OutreachStage,
} from "./models";

// Data source IDs come from env so no workspace identifiers live in the code.
const PIPELINE_DS = process.env.NOTION_PIPELINE_DS ?? "";
const OUTREACH_DS = process.env.NOTION_OUTREACH_DS ?? "";

// Loose shape of a Notion property value; we only read, so keep it permissive.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Prop = any;
type Props = Record<string, Prop>;

function text(p: Prop): string | null {
  if (!p) return null;
  const arr = p.type === "title" ? p.title : p.type === "rich_text" ? p.rich_text : null;
  if (arr) {
    const s = arr.map((t: { plain_text: string }) => t.plain_text).join("").trim();
    return s || null;
  }
  if (p.type === "url") return p.url || null;
  if (p.type === "email") return p.email || null;
  if (p.type === "phone_number") return p.phone_number || null;
  return null;
}
const num = (p: Prop): number | null => (p?.type === "number" && typeof p.number === "number" ? p.number : null);
const sel = (p: Prop): string | null => (p?.type === "select" ? (p.select?.name ?? null) : null);
const multi = (p: Prop): string[] => (p?.type === "multi_select" ? p.multi_select.map((o: { name: string }) => o.name) : []);
const date = (p: Prop): string | null => (p?.type === "date" ? (p.date?.start?.slice(0, 10) ?? null) : null);
const rel = (p: Prop): string[] => (p?.type === "relation" ? p.relation.map((r: { id: string }) => r.id) : []);
function formulaNum(p: Prop): number | null {
  if (p?.type !== "formula") return null;
  const f = p.formula;
  if (f.type === "number" && typeof f.number === "number" && Number.isFinite(f.number)) return f.number;
  if (f.type === "string" && f.string) {
    const m = String(f.string).match(/-?\d+(\.\d+)?/);
    if (!m) return null;
    const v = Number(m[0]);
    return String(f.string).includes("%") ? v / 100 : v;
  }
  return null;
}

function asStatus(s: string | null): DealStatus {
  return (DEAL_STATUSES as readonly string[]).includes(s ?? "") ? (s as DealStatus) : "New";
}
function asStage(s: string | null): OutreachStage {
  return (OUTREACH_STAGES as readonly string[]).includes(s ?? "") ? (s as OutreachStage) : "Inquiry sent";
}

async function queryAll(client: Client, dataSourceId: string) {
  const pages: { id: string; url: string; last_edited_time: string; properties: Props }[] = [];
  let cursor: string | undefined;
  do {
    const res = await client.dataSources.query({ data_source_id: dataSourceId, start_cursor: cursor, page_size: 100 });
    for (const r of res.results) {
      if (r.object === "page" && "properties" in r) {
        pages.push({ id: r.id, url: r.url, last_edited_time: r.last_edited_time, properties: r.properties as Props });
      }
    }
    cursor = res.has_more ? (res.next_cursor ?? undefined) : undefined;
  } while (cursor);
  return pages;
}

function toDeal(p: { id: string; url: string; last_edited_time: string; properties: Props }): Deal {
  const x = p.properties;
  const location = text(x["Location"]);
  // The Notion Margin formula returns percent points (33 = 33%); the app stores fractions.
  const marginPts = formulaNum(x["Margin"]);
  const margin = marginPts == null ? null : marginPts / 100;
  return {
    id: p.id,
    notionUrl: p.url,
    name: text(x["Business"]) ?? "Untitled deal",
    location,
    state: parseState(location),
    region: sel(x["Region"]),
    industry: sel(x["Industry"]),
    status: asStatus(sel(x["Status"])),
    asking: num(x["Asking"]),
    earnings2025: num(x["Earnings 2025"]),
    earnings2024: num(x["Earnings 2024"]),
    ttmEarnings: num(x["TTM Earnings"]),
    earningsType: sel(x["Earnings type"]),
    revenue2025: num(x["Revenue 2025"]),
    multiple: formulaNum(x["Multiple"]),
    margin,
    realEstate: sel(x["Real estate"]),
    dateReceived: date(x["Date received"]),
    nextDeadline: date(x["Next deadline"]),
    deadlineNote: text(x["Deadline note"]),
    notes: text(x["Red flags / notes"]),
    description: text(x["Description"]),
    driveUrl: text(x["Drive folder"]),
    broker: text(x["Broker"]),
    brokerFirm: text(x["Broker firm"]),
    brokerPhone: text(x["Broker phone"]),
    brokerEmail: text(x["Broker email"]),
    lastEdited: p.last_edited_time,
  };
}

function toInquiry(p: { id: string; url: string; last_edited_time: string; properties: Props }): Inquiry {
  const x = p.properties;
  const location = text(x["Location"]);
  const fh = multi(x["Franchise / Home-based"]);
  return {
    id: p.id,
    notionUrl: p.url,
    name: text(x["Business"]) ?? "Untitled listing",
    location,
    state: parseState(location),
    region: sel(x["Region"]),
    industry: sel(x["Industry"]),
    stage: asStage(sel(x["Stage"])),
    asking: num(x["Asking"]),
    revenue: num(x["Revenue"]),
    sde: num(x["SDE"]),
    ebitda: num(x["EBITDA"]),
    earningsType: sel(x["Earnings type"]),
    multiple: formulaNum(x["Multiple"]),
    dateInquired: date(x["Date inquired"]),
    dateNdaSigned: date(x["Date NDA signed"]),
    dateCimReceived: date(x["Date CIM received"]),
    listingUrl: text(x["Listing link"]),
    broker: text(x["Broker"]),
    brokerFirm: text(x["Broker firm"]),
    brokerEmail: text(x["Broker email"]),
    brokerPhone: text(x["Broker phone"]),
    outreachPath: sel(x["Outreach path"]),
    reasonForSelling: text(x["Reason for selling"]),
    franchise: fh.includes("Franchise"),
    homeBased: fh.includes("Home-based"),
    pipelineDealIds: rel(x["Pipeline deal"]),
    lastEdited: p.last_edited_time,
  };
}

export async function fetchFromNotion(token: string): Promise<{ deals: Deal[]; inquiries: Inquiry[] }> {
  if (!PIPELINE_DS || !OUTREACH_DS) throw new Error("NOTION_PIPELINE_DS and NOTION_OUTREACH_DS must be set");
  const client = new Client({ auth: token });
  const [dealPages, inquiryPages] = await Promise.all([queryAll(client, PIPELINE_DS), queryAll(client, OUTREACH_DS)]);
  return { deals: dealPages.map(toDeal), inquiries: inquiryPages.map(toInquiry) };
}
